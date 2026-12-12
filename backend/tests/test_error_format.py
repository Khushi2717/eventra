from tests.conftest import event_payload


def test_validation_errors_use_the_standard_error_envelope(client, admin_headers):
    res = client.post("/api/events", json=event_payload(ticket_price="-5"), headers=admin_headers)
    assert res.status_code == 422
    err = res.json()["error"]
    assert err["code"] == "validation_error" and "ticket_price" in err["message"]


def test_booking_validation_error_names_the_field(client, admin_headers, user_headers):
    ev = client.post("/api/events", json=event_payload(), headers=admin_headers).json()
    res = client.post(f"/api/events/{ev['id']}/book", json={"tickets": 1.5}, headers=user_headers)
    assert res.status_code == 422 and "tickets" in res.json()["error"]["message"]


def test_search_with_naive_datetime_is_a_422_not_a_server_error(client, user_headers):
    res = client.get("/api/events/search", params={"date_from": "2026-12-20T00:00:00"}, headers=user_headers)
    assert res.status_code == 422 and res.json()["error"]["code"] == "validation_error"


def test_search_with_timezone_aware_datetime_works(client, user_headers):
    res = client.get("/api/events/search", params={"date_from": "2026-12-20T00:00:00+05:30"}, headers=user_headers)
    assert res.status_code == 200
