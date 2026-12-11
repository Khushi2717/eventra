import threading
from decimal import Decimal

from sqlalchemy import text

from tests.conftest import event_payload, future, past


def make_event(client, admin_headers, **kw):
    res = client.post("/api/events", json=event_payload(**kw), headers=admin_headers)
    assert res.status_code == 201, res.text
    return res.json()


def book(client, headers, event_id, tickets):
    return client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)


def seats(client, event_id, headers):
    return client.get(f"/api/events/{event_id}", headers=headers).json()["seats_available"]


def force_start_in_past(app, event_id):
    """Simulate time passing: move an event's start into the past directly in the DB."""
    with app.state.session_factory() as db:
        db.execute(text("UPDATE events SET starts_at = '2000-01-01 00:00:00' WHERE id = :i"), {"i": event_id})
        db.commit()


def test_valid_booking_decreases_seats_and_records_everything(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers, ticket_price="1500.50", seats_available=10)
    res = book(client, user_headers, ev["id"], 3)
    assert res.status_code == 201
    b = res.json()
    assert b["tickets"] == 3 and b["status"] == "confirmed"
    assert Decimal(b["unit_price"]) == Decimal("1500.50")
    assert Decimal(b["total_price"]) == Decimal("4501.50")
    assert b["booked_at"] and b["event"]["id"] == ev["id"] and b["reference"]
    assert seats(client, ev["id"], admin_headers) == 7


def test_total_price_uses_price_at_time_of_booking(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers, ticket_price="100", seats_available=10)
    book(client, user_headers, ev["id"], 2)
    client.put(f"/api/events/{ev['id']}", json=event_payload(ticket_price="999", seats_available=8), headers=admin_headers)
    mine = client.get("/api/bookings/me", headers=user_headers).json()
    assert Decimal(mine[0]["unit_price"]) == Decimal("100") and Decimal(mine[0]["total_price"]) == Decimal("200")


def test_invalid_ticket_counts_rejected_and_seats_unchanged(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers, seats_available=5)
    for bad in (0, -1, 1.5, "2", None, True):
        res = book(client, user_headers, ev["id"], bad)
        assert res.status_code == 422, bad
    assert seats(client, ev["id"], admin_headers) == 5


def test_cannot_book_more_than_available(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers, seats_available=5)
    res = book(client, user_headers, ev["id"], 6)
    assert res.status_code == 409 and "seats" in res.json()["error"]["message"].lower()
    assert seats(client, ev["id"], admin_headers) == 5


def test_can_book_exactly_remaining_then_sold_out(client, admin_headers, user_headers, other_user_headers):
    ev = make_event(client, admin_headers, seats_available=2)
    assert book(client, user_headers, ev["id"], 2).status_code == 201
    assert client.get(f"/api/events/{ev['id']}", headers=admin_headers).json()["is_sold_out"] is True
    res = book(client, other_user_headers, ev["id"], 1)
    assert res.status_code == 409 and "sold out" in res.json()["error"]["message"].lower()


def test_cannot_book_started_or_past_event(client, app, admin_headers, user_headers):
    ev = make_event(client, admin_headers, seats_available=5)
    force_start_in_past(app, ev["id"])
    res = book(client, user_headers, ev["id"], 1)
    assert res.status_code == 409 and "started" in res.json()["error"]["message"].lower()
    assert seats(client, ev["id"], admin_headers) == 5


def test_booking_requires_auth_and_existing_event(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers)
    assert client.post(f"/api/events/{ev['id']}/book", json={"tickets": 1}).status_code == 401
    assert book(client, user_headers, 9999, 1).status_code == 404


def test_my_bookings_lists_only_own(client, admin_headers, user_headers, other_user_headers):
    ev = make_event(client, admin_headers)
    book(client, user_headers, ev["id"], 1)
    book(client, other_user_headers, ev["id"], 2)
    mine = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(mine) == 1 and mine[0]["tickets"] == 1


def test_cancel_restores_seats_and_marks_cancelled(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers, seats_available=10)
    b = book(client, user_headers, ev["id"], 4).json()
    res = client.post(f"/api/bookings/{b['id']}/cancel", headers=user_headers)
    assert res.status_code == 200 and res.json()["status"] == "cancelled"
    assert seats(client, ev["id"], admin_headers) == 10


def test_cannot_cancel_twice_and_seats_not_double_restored(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers, seats_available=10)
    b = book(client, user_headers, ev["id"], 4).json()
    client.post(f"/api/bookings/{b['id']}/cancel", headers=user_headers)
    res = client.post(f"/api/bookings/{b['id']}/cancel", headers=user_headers)
    assert res.status_code == 409 and "already" in res.json()["error"]["message"].lower()
    assert seats(client, ev["id"], admin_headers) == 10


def test_only_owner_can_cancel(client, admin_headers, user_headers, other_user_headers):
    ev = make_event(client, admin_headers, seats_available=10)
    b = book(client, user_headers, ev["id"], 2).json()
    # 404 (not 403) so booking ids of other users are not discoverable.
    assert client.post(f"/api/bookings/{b['id']}/cancel", headers=other_user_headers).status_code == 404
    assert client.post(f"/api/bookings/{b['id']}/cancel", headers=admin_headers).status_code == 404
    assert seats(client, ev["id"], admin_headers) == 8


def test_cannot_cancel_after_event_started(client, app, admin_headers, user_headers):
    ev = make_event(client, admin_headers, seats_available=10)
    b = book(client, user_headers, ev["id"], 2).json()
    force_start_in_past(app, ev["id"])
    res = client.post(f"/api/bookings/{b['id']}/cancel", headers=user_headers)
    assert res.status_code == 409 and "started" in res.json()["error"]["message"].lower()
    assert seats(client, ev["id"], admin_headers) == 8


def test_cancel_unknown_booking_404(client, user_headers):
    assert client.post("/api/bookings/12345/cancel", headers=user_headers).status_code == 404


def test_deleting_event_with_bookings_is_rejected(client, admin_headers, user_headers):
    ev = make_event(client, admin_headers)
    book(client, user_headers, ev["id"], 1)
    assert client.delete(f"/api/events/{ev['id']}", headers=admin_headers).status_code == 409


def test_concurrent_bookings_never_oversell(app, client, admin_headers):
    """20 users race for 5 seats (1 ticket each). Exactly 5 succeed; seats end at 0."""
    ev = make_event(client, admin_headers, seats_available=5)
    tokens = []
    for i in range(20):
        client.post("/api/auth/register", json={"name": f"U{i}", "email": f"u{i}@eventra.dev", "password": "Passw0rd!x"})
        r = client.post("/api/auth/login", json={"email": f"u{i}@eventra.dev", "password": "Passw0rd!x"})
        tokens.append({"Authorization": f"Bearer {r.json()['access_token']}"})

    results, barrier = [], threading.Barrier(20)

    def worker(h):
        barrier.wait()
        results.append(book(client, h, ev["id"], 1).status_code)

    threads = [threading.Thread(target=worker, args=(h,)) for h in tokens]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert results.count(201) == 5 and results.count(409) == 15
    assert seats(client, ev["id"], admin_headers) == 0
