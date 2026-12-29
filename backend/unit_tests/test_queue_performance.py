"""Query-count regression checks without touching the application's database."""
import unittest
from datetime import UTC, date, datetime, time
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from app.services.queue import get_queue


class QueueQueryTests(unittest.TestCase):
    def entry(self, number):
        booking = SimpleNamespace(
            id=number, reference=f"SW-{number}", operation_type="unloading",
            driver=SimpleNamespace(full_name="Driver"),
            truck=SimpleNamespace(registration_number=f"TRK-{number}", truck_type="Box Truck", capacity_kg=10000),
            time_slot=SimpleNamespace(slot_date=date(2026, 12, 28), start_time=time(8), end_time=time(9)),
            warehouse=SimpleNamespace(timezone="Asia/Kolkata"),
        )
        return SimpleNamespace(
            id=number, booking_id=number, warehouse_id=1, booking=booking,
            estimated_wait_minutes=5, status="waiting", priority=0, joined_at=datetime.now(UTC),
        )

    def test_dock_lookup_query_count_stays_constant_as_queue_grows(self):
        for size in [1, 100]:
            with self.subTest(size=size), patch("app.services.queue.recalculate_estimates") as estimates:
                entries = [self.entry(number) for number in range(1, size + 1)]
                db = MagicMock()
                db.scalars.return_value.all.return_value = entries
                db.execute.return_value.all.return_value = [(1, "D-01")]
                result = get_queue(db, 1)
                self.assertEqual(len(result), size)
                self.assertEqual(result[0].dock_number, "D-01")
                if size > 1:
                    self.assertIsNone(result[-1].dock_number)
                self.assertEqual(db.scalars.call_count, 1)
                self.assertEqual(db.execute.call_count, 1)
                db.scalar.assert_not_called()
                db.get.assert_not_called()
                estimates.assert_called_once_with(db, 1, entries=entries)

    def test_empty_queue_skips_estimates_and_dock_lookups(self):
        db = MagicMock()
        db.scalars.return_value.all.return_value = []
        with patch("app.services.queue.recalculate_estimates") as estimates:
            self.assertEqual(get_queue(db, 1), [])
            estimates.assert_not_called()
            db.execute.assert_not_called()
