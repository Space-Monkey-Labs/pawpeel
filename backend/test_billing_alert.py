import sys
from unittest.mock import MagicMock

# Create mock modules to avoid import errors for uninstalled packages
mock_firebase_admin = MagicMock()
mock_firebase_admin.credentials = MagicMock()
mock_firebase_admin.storage = MagicMock()
mock_firebase_admin.firestore = MagicMock()

mock_genai = MagicMock()
mock_google = MagicMock()
mock_google.genai = mock_genai

sys.modules["firebase_admin"] = mock_firebase_admin
sys.modules["firebase_admin.credentials"] = mock_firebase_admin.credentials
sys.modules["firebase_admin.storage"] = mock_firebase_admin.storage
sys.modules["firebase_admin.firestore"] = mock_firebase_admin.firestore
sys.modules["google"] = mock_google
sys.modules["google.genai"] = mock_genai
sys.modules["resend"] = MagicMock()
sys.modules["stripe"] = MagicMock()

import unittest
from unittest.mock import patch
import json
import base64
import os
import asyncio

# Set mock environment variables
os.environ["TELEGRAM_BOT_TOKEN"] = "mock_token"
os.environ["TELEGRAM_CHAT_ID"] = "mock_chat_id"
os.environ["ADMIN_SECRET"] = "mock_admin_secret"
os.environ["RESEND_API_KEY"] = "mock_resend"
os.environ["STRIPE_SECRET_KEY"] = "mock_stripe"
os.environ["GCP_BUDGET_WEBHOOK_SECRET"] = "mock_budget_secret"

from fastapi import HTTPException
from main import app, notified_alerts_cache, gcp_budget_webhook

class _BudgetRequest:
    def __init__(self, token="mock_budget_secret"):
        self.query_params = {"token": token} if token else {}
        self.headers = {}

def _budget(payload, token="mock_budget_secret"):
    return asyncio.run(gcp_budget_webhook(payload, _BudgetRequest(token)))

class TestBillingAlertWebhook(unittest.TestCase):
    def setUp(self):
        notified_alerts_cache.clear()

    def test_rejects_missing_token(self):
        from main import PubSubMessage
        payload = PubSubMessage(message={"data": ""}, subscription="projects/pawpeel/subscriptions/budget-sub")
        with self.assertRaises(HTTPException) as caught:
            _budget(payload, token="")
        self.assertEqual(caught.exception.status_code, 401)

    @patch("main.db", None) # Disable Firestore for in-memory test
    @patch("requests.post")
    def test_routine_update_skipped(self, mock_post):
        # Payload mimicking a routine cost update (no alertThresholdExceeded)
        data = {
            "budgetDisplayName": "PawPeel Budget",
            "costAmount": 4.20,
            "costIntervalStart": "2026-07-01T00:00:00Z",
            "budgetAmount": 20.00,
            "budgetAmountType": "SPECIFIED_AMOUNT",
            "currencyCode": "USD"
        }
        data_b64 = base64.b64encode(json.dumps(data).encode("utf-8")).decode("utf-8")
        
        from main import PubSubMessage
        payload = PubSubMessage(
            message={"data": data_b64},
            subscription="projects/pawpeel/subscriptions/budget-sub"
        )
        
        response = _budget(payload)
        
        # Verify it skipped sending Telegram message
        self.assertTrue(response["ok"])
        self.assertEqual(response["message"], "Skipped routine update")
        mock_post.assert_not_called()

    @patch("main.db", None) # Disable Firestore for in-memory test
    @patch("requests.post")
    def test_threshold_alert_sent_once(self, mock_post):
        # Mock successful telegram send response
        mock_post.return_value.status_code = 200
        
        data = {
            "budgetDisplayName": "PawPeel Budget",
            "costAmount": 10.01,
            "costIntervalStart": "2026-07-01T00:00:00Z",
            "budgetAmount": 20.00,
            "budgetAmountType": "SPECIFIED_AMOUNT",
            "currencyCode": "USD",
            "alertThresholdExceeded": 0.5
        }
        data_b64 = base64.b64encode(json.dumps(data).encode("utf-8")).decode("utf-8")
        
        from main import PubSubMessage
        payload = PubSubMessage(
            message={"data": data_b64},
            subscription="projects/pawpeel/subscriptions/budget-sub"
        )
        
        # 1. Send first alert
        response1 = _budget(payload)
        
        self.assertTrue(response1["ok"])
        mock_post.assert_called_once()
        mock_post.reset_mock()
        
        # 2. Send second alert (periodic repeat of same threshold)
        response2 = _budget(payload)
        self.assertTrue(response2["ok"])
        self.assertEqual(response2["message"], "Already notified (Memory)")
        mock_post.assert_not_called()

    @patch("requests.post")
    def test_firestore_deduplication(self, mock_post):
        mock_post.return_value.status_code = 200
        
        # Mock Firestore db client
        mock_db = MagicMock()
        mock_doc = MagicMock()
        mock_doc.exists = False # first time doesn't exist
        mock_db.collection.return_value.document.return_value.get.return_value = mock_doc
        
        import main
        main.db = mock_db
        
        data = {
            "budgetDisplayName": "PawPeel Budget",
            "costAmount": 10.01,
            "costIntervalStart": "2026-07-01T00:00:00Z",
            "budgetAmount": 20.00,
            "budgetAmountType": "SPECIFIED_AMOUNT",
            "currencyCode": "USD",
            "alertThresholdExceeded": 0.5
        }
        data_b64 = base64.b64encode(json.dumps(data).encode("utf-8")).decode("utf-8")
        
        from main import PubSubMessage
        payload = PubSubMessage(
            message={"data": data_b64},
            subscription="projects/pawpeel/subscriptions/budget-sub"
        )
        
        # First call (not exists)
        response1 = _budget(payload)
        self.assertTrue(response1["ok"])
        mock_post.assert_called_once()
        mock_post.reset_mock()
        
        # Mock that doc now exists
        mock_doc.exists = True
        response2 = _budget(payload)
        self.assertTrue(response2["ok"])
        self.assertEqual(response2["message"], "Already notified (Firestore)")
        mock_post.assert_not_called()

if __name__ == "__main__":
    unittest.main()
