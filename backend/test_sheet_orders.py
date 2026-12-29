"""Offline checks: never initialize Firebase or call Stripe/email services."""
import ast
import asyncio
import json
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, AsyncMock
import uuid
from fastapi import FastAPI, HTTPException, Request, Header
from pydantic import BaseModel
from google.api_core.exceptions import AlreadyExists
sys.path.insert(0, str(Path(__file__).parent))
from pricing import CATALOG_VERSION, DIGITAL_PACK_CENTS, quote_order, describe_item

source = ast.parse(Path(__file__).with_name('main.py').read_text(encoding='utf-8'))
names = {
    'OrderItem', 'ShippingDetails', 'OrderPayload', 'VerifyPayload',
    'fulfill_order', 'create_payment_intent', 'place_order', 'stripe_webhook',
    'admin_verify', 'TrackingUpdatePayload', 'update_order_tracking',
}
module = ast.Module(
    body=[
        node for node in source.body
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and node.name in names
    ],
    type_ignores=[],
)


class SheetOrderTests(unittest.TestCase):
    def setUp(self):
        self.intent = SimpleNamespace(
            id='pi_verified',
            client_secret='secret',
            status='succeeded',
            amount_received=2499,
            metadata={'orderId': 'ORD-TEST'},
        )
        self.stripe = SimpleNamespace(
            api_key='sk_test_offline',
            PaymentIntent=SimpleNamespace(
                create=Mock(return_value=self.intent),
                retrieve=Mock(return_value=self.intent),
            ),
            Webhook=SimpleNamespace(construct_event=Mock()),
            error=SimpleNamespace(SignatureVerificationError=ValueError),
        )
        self.doc = Mock()
        self.doc.get.return_value.exists = False
        self.db = Mock()
        self.db.collection.return_value.document.return_value = self.doc
        self.env = {
            'app': FastAPI(),
            'BaseModel': BaseModel,
            'HTTPException': HTTPException,
            'Request': Request,
            'Header': Header,
            'quote_order': quote_order,
            'describe_item': describe_item,
            'CATALOG_VERSION': CATALOG_VERSION,
            'DIGITAL_PACK_CENTS': DIGITAL_PACK_CENTS,
            'STYLE_PROMPTS': {'kawaii': ''},
            'stripe': self.stripe,
            'uuid': uuid,
            'json': json,
            'os': SimpleNamespace(getenv=lambda key: None),
            'db': self.db,
            'firestore': SimpleNamespace(SERVER_TIMESTAMP='server-time'),
            'AlreadyExists': AlreadyExists,
            'ADMIN_SECRET': 'offline-secret',
            'resend': SimpleNamespace(api_key=None),
        }
        exec(compile(module, 'isolated_order_routes', 'exec'), self.env)
        self.payload = {
            'catalogVersion': CATALOG_VERSION,
            'items': [{'size': 'medium', 'quantity': 2}],
            'styleId': 'kawaii',
            'total': 24.99,
            'imageUrl': 'https://example.com/art.png',
            'shipping': dict(
                fullName='Test Buyer',
                email='test@example.com',
                address='Test Address',
                city='Test City',
                state='CA',
                zip='90001',
                country='US',
            ),
        }

    def run_async(self, name, *args, **kwargs):
        return asyncio.run(self.env[name](*args, **kwargs))

    def test_all_nine_variants_mixed_sizes_digital_pack_and_promo(self):
        for size, count in [('small', 20), ('medium', 9), ('large', 4)]:
            for sheets, total in [(1, 1699), (2, 2499), (4, 3699)]:
                q = quote_order([{'size': size, 'quantity': sheets}])
                self.assertEqual(q['stickerCount'], count * sheets)
                self.assertEqual(q['totalCents'], total)
                self.assertEqual(q['shippingCents'], 0)

        # Mixed sizes (1x medium + 1x small = 2 sheets, 29 stickers) + digital pack + SAVE15
        q_mix = quote_order(
            [{'size': 'medium', 'quantity': 1}, {'size': 'small', 'quantity': 1}],
            promo_code='SAVE15',
            digital_pack=True,
        )
        self.assertEqual(q_mix['sheetCount'], 2)
        self.assertEqual(q_mix['stickerCount'], 29)
        self.assertEqual(q_mix['digitalPack'], True)
        self.assertEqual(q_mix['digitalPackCents'], 399)
        self.assertEqual(q_mix['discountCents'], 375)  # round(2499 * 0.15) = 375
        self.assertEqual(q_mix['totalCents'], 2499 - 375 + 399)

    def test_invalid_bundles_sizes_and_promos(self):
        for items in [
            [],
            [{'size': 'small', 'quantity': True}],
            [{'size': 'small', 'quantity': 3}],
            [{'size': 'small', 'quantity': 5}],
            [{'size': 'small', 'quantity': -1}],
            [{'size': 'small', 'quantity': '2'}],
            [{'size': 'huge', 'quantity': 2}],
            [{'size': 'small', 'quantity': 1}] * 3,
        ]:
            with self.assertRaises(ValueError):
                quote_order(items)
        for promo in ['PAWTEST', 'ANYTHING', 'FAKE30']:
            with self.assertRaises(ValueError):
                quote_order(self.payload['items'], promo)

    def test_payment_amount_and_metadata_with_digital_pack(self):
        payload = {
            **self.payload,
            'items': [{'size': 'medium', 'quantity': 1}, {'size': 'small', 'quantity': 1}],
            'digitalPack': True,
            'total': 28.98,
        }
        result = self.run_async('create_payment_intent', payload)
        args = self.stripe.PaymentIntent.create.call_args.kwargs
        self.assertEqual(args['amount'], 2898)
        self.assertEqual(args['metadata']['sheetCount'], '2')
        self.assertEqual(args['metadata']['stickerCount'], '29')
        self.assertEqual(args['metadata']['digitalPack'], 'true')
        self.assertEqual(args['metadata']['digitalPackCents'], '399')
        self.assertEqual(result['paymentIntentId'], 'pi_verified')

    def test_tampered_total_and_legacy_checkout_rejected(self):
        for changes in [
            {'total': 0.5},
            {'catalogVersion': 'sheets-v1'},
            {'styleId': 'unknown'},
            {'shipping': {'country': 'CA'}},
            {'imageUrl': '/sample.png'},
        ]:
            with self.assertRaises(HTTPException):
                self.run_async('create_payment_intent', {**self.payload, **changes})
        self.stripe.PaymentIntent.create.assert_not_called()

    def test_fulfillment_persists_counts_digital_pack_and_legacy_labels(self):
        payload = {**self.payload, 'digitalPack': True, 'total': 28.98}
        self.run_async('create_payment_intent', payload)
        meta = self.stripe.PaymentIntent.create.call_args.kwargs['metadata']
        self.run_async('fulfill_order', 'ORD-TEST', meta, 28.98)
        saved = self.doc.create.call_args.args[0]
        self.assertEqual(saved['items'][0]['unit'], 'sheet')
        self.assertEqual(saved['sheetCount'], 2)
        self.assertEqual(saved['stickerCount'], 18)
        self.assertEqual(saved['digitalPack'], True)
        self.assertEqual(saved['styleId'], 'kawaii')
        self.assertEqual(saved['trackingProvider'], 'Letter-Track')
        self.assertEqual(saved['pricing']['totalCents'], 2898)
        self.assertEqual(saved['pricing']['digitalPackCents'], 399)
        self.assertEqual(describe_item({'size': 'medium', 'quantity': 2}), '2x medium sticker')

    def test_duplicate_order_does_not_overwrite(self):
        self.doc.get.return_value.exists = True
        self.run_async('fulfill_order', 'ORD-TEST', {}, 24.99)
        self.doc.create.assert_not_called()

    def test_storage_failure_is_reported(self):
        self.doc.create.side_effect = RuntimeError('offline')
        with self.assertRaises(HTTPException):
            self.run_async('fulfill_order', 'ORD-TEST', {}, 24.99)

    def test_confirmation_accepts_minimal_payload_and_uses_paid_metadata(self):
        self.env['fulfill_order'] = AsyncMock()
        minimal = self.env['OrderPayload'](orderId='ORD-TEST', paymentIntentId='pi_verified')
        self.run_async('place_order', minimal)
        self.assertEqual(self.env['fulfill_order'].call_args.args[1]['orderId'], 'ORD-TEST')
        self.assertEqual(self.env['fulfill_order'].call_args.args[2], 24.99)
        self.intent.status = 'processing'
        with self.assertRaises(HTTPException):
            self.run_async('place_order', minimal)

    def test_webhook_requires_signature_configuration(self):
        request = SimpleNamespace(body=AsyncMock(return_value=b'{}'), headers={})
        with self.assertRaises(HTTPException):
            self.run_async('stripe_webhook', request)

    def test_admin_verify_accepts_secret_and_passcode(self):
        self.assertEqual(self.run_async('admin_verify', self.env['VerifyPayload'](secret='offline-secret')), {'valid': True})
        self.assertEqual(self.run_async('admin_verify', self.env['VerifyPayload'](passcode='offline-secret')), {'valid': True})
        with self.assertRaises(HTTPException):
            self.run_async('admin_verify', self.env['VerifyPayload'](secret='wrong'))

    def test_tracking_requires_admin_and_accepts_tracking_number_or_reference(self):
        payload = self.env['TrackingUpdatePayload'](trackingReference='REF', trackingUrl='https://evil.example/track')
        with self.assertRaises(HTTPException):
            self.run_async('update_order_tracking', 'ORD-TEST', payload, 'wrong')
        with self.assertRaises(HTTPException):
            self.run_async('update_order_tracking', 'ORD-TEST', payload, 'offline-secret')
        self.doc.get.return_value.exists = True
        payload2 = self.env['TrackingUpdatePayload'](trackingNumber='LT-999', trackingUrl='https://www.lettertrackpro.com/track')
        self.run_async('update_order_tracking', 'ORD-TEST', payload2, 'offline-secret')
        saved = self.doc.update.call_args.args[0]
        self.assertEqual(saved['trackingReference'], 'LT-999')
        self.assertEqual(saved['trackingNumber'], 'LT-999')


if __name__ == '__main__':
    unittest.main()
