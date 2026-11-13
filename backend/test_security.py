"""Offline checks for auth, client IP, artwork references, and the in-process rate limiter."""
import os
import unittest
from types import SimpleNamespace

from security import (
    allow_action,
    allowed_origins,
    artwork_reference_ok,
    budget_webhook_authorized,
    client_ip,
    generation_test_bypass_enabled,
    secrets_equal,
)


def _request(headers=None, host=None):
    return SimpleNamespace(headers=headers or {}, client=SimpleNamespace(host=host) if host else None)


class SecurityTests(unittest.TestCase):
    def test_secrets_equal_is_exact_and_fail_closed(self):
        self.assertTrue(secrets_equal("correct-horse", "correct-horse"))
        self.assertFalse(secrets_equal("correct-hors", "correct-horse"))
        self.assertFalse(secrets_equal("correct-horse", ""))
        self.assertFalse(secrets_equal(None, "correct-horse"))
        self.assertFalse(secrets_equal("", "correct-horse"))

    def test_client_ip_uses_rightmost_public_forwarded_address(self):
        spoofed = _request({"x-forwarded-for": "8.8.8.8, 1.1.1.1"})
        self.assertEqual(client_ip(spoofed), "1.1.1.1")
        with_private_hop = _request({"x-forwarded-for": "8.8.8.8, 1.1.1.1, 10.1.2.3"})
        self.assertEqual(client_ip(with_private_hop), "1.1.1.1")
        only_private = _request({"x-forwarded-for": "10.0.0.8"})
        self.assertEqual(client_ip(only_private), "10.0.0.8")
        self.assertEqual(client_ip(_request(host="127.0.0.1")), "127.0.0.1")
        self.assertEqual(client_ip(_request({"x-real-ip": "203.0.113.20"}, host="10.0.0.1")), "203.0.113.20")

    def test_origins_default_and_reject_wildcard(self):
        previous = os.environ.pop("ALLOWED_ORIGINS", None)
        try:
            origins = allowed_origins()
            self.assertIn("https://pawpeel.com", origins)
            self.assertIn("https://www.pawpeel.com", origins)
            self.assertIn("http://localhost:3000", origins)
            self.assertNotIn("*", origins)
            os.environ["ALLOWED_ORIGINS"] = "https://preview.example, *"
            overridden = allowed_origins()
            self.assertEqual(overridden, ["https://preview.example"])
            os.environ["ALLOWED_ORIGINS"] = "*"
            self.assertIn("https://pawpeel.com", allowed_origins())
        finally:
            if previous is None:
                os.environ.pop("ALLOWED_ORIGINS", None)
            else:
                os.environ["ALLOWED_ORIGINS"] = previous

    def test_artwork_references(self):
        private = "stickers/123e4567-e89b-12d3-a456-426614174000.png"
        self.assertTrue(artwork_reference_ok(private))
        self.assertTrue(artwork_reference_ok("https://storage.googleapis.com/bucket/stickers/old.png"))
        self.assertFalse(artwork_reference_ok("/sample.png"))
        self.assertFalse(artwork_reference_ok("http://storage.googleapis.com/bucket/a.png"))
        self.assertFalse(artwork_reference_ok("https://example.com/" + ("a" * 500)))
        self.assertFalse(artwork_reference_ok("stickers/not-a-uuid.png"))

    def test_generation_bypass_requires_explicit_non_production_env(self):
        keys = ("ALLOW_GENERATION_TEST_BYPASS", "ENVIRONMENT")
        previous = {key: os.environ.get(key) for key in keys}
        try:
            os.environ.pop("ALLOW_GENERATION_TEST_BYPASS", None)
            os.environ["ENVIRONMENT"] = "development"
            self.assertFalse(generation_test_bypass_enabled())
            os.environ["ALLOW_GENERATION_TEST_BYPASS"] = "true"
            os.environ["ENVIRONMENT"] = "production"
            self.assertFalse(generation_test_bypass_enabled())
            os.environ["ENVIRONMENT"] = "development"
            self.assertTrue(generation_test_bypass_enabled())
            os.environ["ENVIRONMENT"] = ""
            self.assertFalse(generation_test_bypass_enabled())
        finally:
            for key, value in previous.items():
                if value is None:
                    os.environ.pop(key, None)
                else:
                    os.environ[key] = value

    def test_budget_webhook_secret_required(self):
        previous = os.environ.get("GCP_BUDGET_WEBHOOK_SECRET")
        try:
            os.environ["GCP_BUDGET_WEBHOOK_SECRET"] = "budget-secret"
            ok = SimpleNamespace(query_params={"token": "budget-secret"}, headers={})
            self.assertTrue(budget_webhook_authorized(ok))
            header = SimpleNamespace(query_params={}, headers={"x-budget-webhook-token": "budget-secret"})
            self.assertTrue(budget_webhook_authorized(header))
            missing = SimpleNamespace(query_params={}, headers={})
            self.assertFalse(budget_webhook_authorized(missing))
            os.environ["GCP_BUDGET_WEBHOOK_SECRET"] = ""
            self.assertFalse(budget_webhook_authorized(ok))
        finally:
            if previous is None:
                os.environ.pop("GCP_BUDGET_WEBHOOK_SECRET", None)
            else:
                os.environ["GCP_BUDGET_WEBHOOK_SECRET"] = previous

    def test_memory_rate_limit_when_firestore_is_unavailable(self):
        import uuid
        identity = f"203.0.113.{uuid.uuid4().hex[:8]}"
        for _ in range(3):
            self.assertTrue(allow_action(None, "unit-contact", identity, 3, 600))
        self.assertFalse(allow_action(None, "unit-contact", identity, 3, 600))
        self.assertTrue(allow_action(None, "unit-contact", f"other-{uuid.uuid4().hex}", 3, 600))


if __name__ == "__main__":
    unittest.main()
