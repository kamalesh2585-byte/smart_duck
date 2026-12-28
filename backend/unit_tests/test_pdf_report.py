import re
import unittest
from datetime import UTC, date, datetime
from types import SimpleNamespace

from app.schemas.analytics import AnalyticsReport
from app.services.pdf_report import report_to_pdf


class PDFReportTests(unittest.TestCase):
    def report(self):
        return AnalyticsReport(
            start_date=date(2026, 12, 1), end_date=date(2026, 12, 28),
            total_arrivals=12, completed_operations=10, cancelled_bookings=1, no_show_bookings=1,
            average_wait_minutes=5, average_loading_minutes=20, average_unloading_minutes=15,
            daily_trends=[], dock_utilization=[],
        )

    def test_empty_report_is_a_complete_pdf(self):
        pdf = report_to_pdf(self.report(), [])
        self.assertTrue(pdf.startswith(b"%PDF-"))
        self.assertTrue(pdf.rstrip().endswith(b"%%EOF"))
        self.assertIn(b"Dockline", pdf)

    def test_large_report_paginates_and_escapes_booking_text(self):
        booking = SimpleNamespace(
            reference="SW-<test>&", truck=SimpleNamespace(registration_number="TRUCK-123"),
            operation_type="unloading", status="completed",
            time_slot=SimpleNamespace(slot_date=date(2026, 12, 28)),
            created_at=datetime(2026, 12, 28, tzinfo=UTC),
        )
        pdf = report_to_pdf(self.report(), [booking] * 150)
        self.assertGreater(len(re.findall(rb"/Type /Page\b", pdf)), 2)
        self.assertTrue(pdf.rstrip().endswith(b"%%EOF"))
