"""Isolated tests; no database connection or demo data changes."""
import unittest
from datetime import UTC, date, datetime, time
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from app.core.timezone import booking_day_bounds_utc
from app.schemas.qr import QRVerifyRequest
from app.services.qr import get_qr_code, verify_booking


class GatePassDateTests(unittest.TestCase):
    def test_december_29_pass_is_valid_in_india_while_new_york_is_december_28(self):
        booking = self.booking()
        booking.time_slot.slot_date = date(2026, 12, 29)
        booking.reference = "SW-20261229-TEST"
        with patch("app.services.qr.datetime") as clock, \
                patch("app.services.qr._load_booking", return_value=booking), \
                patch("app.services.qr.commit"), patch("app.services.qr.log_audit"), \
                patch("app.services.qr.queue_event"):
            clock.now.return_value = datetime(2026, 12, 29, 3, 43, 16, tzinfo=UTC)
            result = verify_booking(
                MagicMock(), QRVerifyRequest(booking_reference=booking.reference),
                SimpleNamespace(id=3, role="admin"),
            )
            self.assertEqual(result.result.value, "valid")

    def booking(self):
        return SimpleNamespace(
            id=1, reference="SW-20261228-TEST", status="confirmed", checked_in_at=None,
            driver_id=2, driver=SimpleNamespace(full_name="Test Driver"),
            truck=SimpleNamespace(registration_number="TEST-1", truck_type="Box Truck"),
            warehouse_id=1, warehouse=SimpleNamespace(name="Test", timezone="Asia/Kolkata"),
            time_slot=SimpleNamespace(slot_date=date(2026, 12, 28), start_time=time(20), end_time=time(21)),
            operation_type="unloading", goods_description="Pallets", qr_token="SWQ-test",
        )

    def test_verification_accepts_only_booked_warehouse_date(self):
        cases = [
            (datetime(2026, 12, 27, 18, 29, 59, tzinfo=UTC), "wrong_time"),
            (datetime(2026, 12, 27, 18, 30, tzinfo=UTC), "valid"),
            (datetime(2026, 12, 28, 3, tzinfo=UTC), "valid"),
            (datetime(2026, 12, 28, 18, 29, 59, tzinfo=UTC), "valid"),
            (datetime(2026, 12, 28, 18, 30, tzinfo=UTC), "wrong_time"),
        ]
        for instant, expected in cases:
            with self.subTest(instant=instant), patch("app.services.qr.datetime") as clock, \
                    patch("app.services.qr._load_booking", return_value=self.booking()), \
                    patch("app.services.qr.commit"), patch("app.services.qr.log_audit"), \
                    patch("app.services.qr.queue_event"):
                clock.now.return_value = instant
                result = verify_booking(MagicMock(), QRVerifyRequest(booking_reference="SW-20261228-TEST"),
                                        SimpleNamespace(id=3, role="admin"))
                self.assertEqual(result.result.value, expected)

    def test_direct_checkin_rejects_other_date(self):
        from app.core.errors import APIError
        from app.services.operations import check_in_booking

        db = MagicMock()
        db.scalar.return_value = self.booking()
        with patch("app.services.operations.datetime") as clock:
            clock.now.return_value = datetime(2026, 12, 28, 18, 30, tzinfo=UTC)
            with self.assertRaises(APIError):
                check_in_booking(db, 1, SimpleNamespace(id=3, role="admin"))
            self.assertIsNone(db.scalar.return_value.checked_in_at)

    def test_download_expiry_is_next_local_midnight(self):
        with patch("app.services.qr.datetime") as clock:
            clock.now.return_value = datetime(2026, 12, 28, 3, tzinfo=UTC)
            result = get_qr_code(MagicMock(), self.booking(), SimpleNamespace(id=3, role="admin"))
            self.assertEqual(result.valid_until, datetime(2026, 12, 28, 18, 30, tzinfo=UTC))

    def test_daylight_saving_dates_have_correct_midnights(self):
        for day, hours in [(date(2026, 3, 8), 23), (date(2026, 11, 1), 25)]:
            start, end = booking_day_bounds_utc(day, "America/New_York")
            self.assertEqual((end - start).total_seconds(), hours * 3600)
