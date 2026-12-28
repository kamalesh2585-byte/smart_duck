"""Paginated operational reports for the authenticated analytics export."""
import io
from collections.abc import Sequence
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import LongTable, Paragraph, SimpleDocTemplate, Spacer, TableStyle

from app.models import Booking
from app.schemas.analytics import AnalyticsReport


def report_to_pdf(report: AnalyticsReport, bookings: Sequence[Booking]) -> bytes:
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer, pagesize=landscape(A4), rightMargin=16 * mm, leftMargin=16 * mm,
        topMargin=16 * mm, bottomMargin=18 * mm, title="Dockline Warehouse Operational Report",
        author="Dockline",
    )
    styles = getSampleStyleSheet()
    story = [Paragraph("Dockline | Warehouse Operational Report", styles["Title"]),
             Paragraph(f"Reporting period: {report.start_date} to {report.end_date}", styles["Normal"]),
             Spacer(1, 6 * mm)]

    def section(title: str, headers: list[str], rows: list[list[object]]) -> None:
        story.append(Paragraph(title, styles["Heading2"]))
        cells = [[Paragraph(escape(str(value)), styles["BodyText"]) for value in headers]]
        cells.extend([[Paragraph(escape(str(value)), styles["BodyText"]) for value in row] for row in rows])
        if not rows:
            cells.append([Paragraph("No records for this period.", styles["BodyText"])] + [""] * (len(headers) - 1))
        table = LongTable(cells, colWidths=[document.width / len(headers)] * len(headers), repeatRows=1, hAlign="LEFT")
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e7ece4")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f7f8f4")]),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ("LINEBELOW", (0, 0), (-1, 0), 0.7, colors.HexColor("#aeb9a6")),
        ]))
        story.extend([table, Spacer(1, 5 * mm)])

    section("Operational summary", ["Metric", "Value"], [
        ["Total arrivals", report.total_arrivals], ["Completed operations", report.completed_operations],
        ["Cancelled bookings", report.cancelled_bookings], ["No-show bookings", report.no_show_bookings],
        ["Average wait (minutes)", report.average_wait_minutes],
        ["Average loading (minutes)", report.average_loading_minutes],
        ["Average unloading (minutes)", report.average_unloading_minutes],
    ])
    section("Daily activity", ["Date", "Bookings", "Completed", "Cancelled", "No-show"], [
        [p.date, p.bookings, p.completed, p.cancelled, p.no_show] for p in report.daily_trends
    ])
    section("Dock utilisation", ["Dock", "Completed operations", "Busy minutes", "Utilisation (%)"], [
        [d.dock_number, d.completed_operations, d.busy_minutes, d.utilization_percent] for d in report.dock_utilization
    ])
    section("Booking details", ["Reference", "Truck", "Operation", "Status", "Slot date", "Created (UTC)"], [
        [b.reference, b.truck.registration_number, b.operation_type, b.status, b.time_slot.slot_date,
         b.created_at.isoformat()] for b in bookings
    ])

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#687560"))
        canvas.drawString(16 * mm, 10 * mm, "Dockline | Warehouse operations")
        canvas.drawRightString(landscape(A4)[0] - 16 * mm, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()

    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()
