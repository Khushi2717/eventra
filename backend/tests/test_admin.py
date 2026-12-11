from decimal import Decimal

from tests.conftest import event_payload, past
from tests.test_bookings import book, force_start_in_past, make_event


def test_search_can_include_past_events(client, app, admin_headers):
    ev = make_event(client, admin_headers, code="PAST")
    force_start_in_past(app, ev["id"])
    assert client.get("/api/events/search", headers=admin_headers).json() == []
    res = client.get("/api/events/search", params={"include_past": True}, headers=admin_headers)
    assert [e["code"] for e in res.json()] == ["PAST"]


def test_admin_stats_requires_admin(client, user_headers):
    assert client.get("/api/admin/stats").status_code == 401
    assert client.get("/api/admin/stats", headers=user_headers).status_code == 403


def test_admin_stats_totals_exclude_cancelled_bookings(client, admin_headers, user_headers):
    a = make_event(client, admin_headers, code="A", ticket_price="100", seats_available=10)
    b = make_event(client, admin_headers, code="B", ticket_price="50", seats_available=10)
    book(client, user_headers, a["id"], 2)
    cancelled = book(client, user_headers, b["id"], 4).json()
    client.post(f"/api/bookings/{cancelled['id']}/cancel", headers=user_headers)
    stats = client.get("/api/admin/stats", headers=admin_headers).json()
    assert stats["total_events"] == 2 and stats["total_users"] == 2
    assert stats["confirmed_bookings"] == 1 and stats["cancelled_bookings"] == 1
    assert stats["tickets_sold"] == 2 and Decimal(stats["revenue"]) == Decimal("200")
    by_code = {e["code"]: e for e in stats["events"]}
    assert by_code["A"]["tickets_sold"] == 2 and by_code["B"]["tickets_sold"] == 0
