from tests.conftest import event_payload, future, past


def create(client, headers, **kw):
    return client.post("/api/events", json=event_payload(**kw), headers=headers)


def test_admin_can_create_event(client, admin_headers):
    res = create(client, admin_headers)
    assert res.status_code == 201
    body = res.json()
    assert body["id"] and body["code"] == "CONC-001" and body["seats_available"] == 100
    assert body["is_sold_out"] is False and body["has_started"] is False


def test_regular_user_cannot_create_update_delete_or_add_seats(client, admin_headers, user_headers):
    assert create(client, user_headers).status_code == 403
    eid = create(client, admin_headers).json()["id"]
    assert client.put(f"/api/events/{eid}", json=event_payload(), headers=user_headers).status_code == 403
    assert client.delete(f"/api/events/{eid}", headers=user_headers).status_code == 403
    assert client.post(f"/api/events/{eid}/add-seats", json={"seats": 5}, headers=user_headers).status_code == 403


def test_unauthenticated_cannot_create(client):
    assert client.post("/api/events", json=event_payload()).status_code == 401


def test_duplicate_event_code_rejected_on_create(client, admin_headers):
    create(client, admin_headers)
    res = create(client, admin_headers, name="Other")
    assert res.status_code == 409 and "code" in res.json()["error"]["message"].lower()


def test_duplicate_event_code_rejected_on_update_but_own_code_allowed(client, admin_headers):
    create(client, admin_headers, code="A-1")
    b = create(client, admin_headers, code="B-1").json()
    clash = client.put(f"/api/events/{b['id']}", json=event_payload(code="A-1"), headers=admin_headers)
    assert clash.status_code == 409
    same = client.put(f"/api/events/{b['id']}", json=event_payload(code="B-1", name="Renamed"), headers=admin_headers)
    assert same.status_code == 200 and same.json()["name"] == "Renamed"


def test_event_validation(client, admin_headers):
    assert create(client, admin_headers, ticket_price="-1").status_code == 422
    assert create(client, admin_headers, seats_available=-5).status_code == 422
    assert create(client, admin_headers, category="bogus").status_code == 422
    assert create(client, admin_headers, name="").status_code == 422


def test_delete_event(client, admin_headers):
    eid = create(client, admin_headers).json()["id"]
    assert client.delete(f"/api/events/{eid}", headers=admin_headers).status_code == 204
    assert client.get(f"/api/events/{eid}", headers=admin_headers).status_code == 404


def test_update_missing_event_is_404(client, admin_headers):
    assert client.put("/api/events/999", json=event_payload(), headers=admin_headers).status_code == 404


def test_add_seats(client, admin_headers):
    eid = create(client, admin_headers, seats_available=10).json()["id"]
    res = client.post(f"/api/events/{eid}/add-seats", json={"seats": 50}, headers=admin_headers)
    assert res.status_code == 200 and res.json()["seats_available"] == 60
    for bad in (0, -3, 2.5):
        assert client.post(f"/api/events/{eid}/add-seats", json={"seats": bad}, headers=admin_headers).status_code == 422


def test_list_returns_only_upcoming_events_soonest_first(client, admin_headers):
    create(client, admin_headers, code="LATE", starts_at=future(200))
    create(client, admin_headers, code="SOON", starts_at=future(5))
    create(client, admin_headers, code="OLD", starts_at=past(5))
    codes = [e["code"] for e in client.get("/api/events", headers=admin_headers).json()]
    assert codes == ["SOON", "LATE"]


def test_search_filters(client, admin_headers):
    create(client, admin_headers, code="C1", name="Jazz Night", venue="Blue Hall", category="concert", ticket_price="500", starts_at=future(24))
    create(client, admin_headers, code="K1", name="PyCon India", venue="Expo Centre", category="conference", ticket_price="3000", starts_at=future(100))
    create(client, admin_headers, code="S1", name="Derby", venue="Blue Stadium", category="sports", ticket_price="900", starts_at=future(300))

    def codes(**params):
        return sorted(e["code"] for e in client.get("/api/events/search", params=params, headers=admin_headers).json())

    assert codes(q="jazz") == ["C1"]
    assert codes(venue="blue") == ["C1", "S1"]
    assert codes(category="conference") == ["K1"]
    assert codes(min_price=800, max_price=1000) == ["S1"]
    assert codes(date_from=future(50), date_to=future(150)) == ["K1"]
    assert codes(q="blue", category="sports") == ["S1"]
    assert codes(q="zzz") == []
    assert client.get("/api/events/search", params={"min_price": 10, "max_price": 1}, headers=admin_headers).status_code == 422


def test_all_event_read_endpoints_require_authentication(client, admin_headers):
    """Assessment lists the Events section as (Protected): reads need a valid token too."""
    eid = create(client, admin_headers).json()["id"]
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search").status_code == 401
    assert client.get(f"/api/events/{eid}").status_code == 401
    assert client.get("/api/events", headers=admin_headers).status_code == 200


def test_regular_user_can_read_events(client, admin_headers, user_headers):
    eid = create(client, admin_headers).json()["id"]
    assert client.get("/api/events", headers=user_headers).status_code == 200
    assert client.get(f"/api/events/{eid}", headers=user_headers).status_code == 200
