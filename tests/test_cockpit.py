import json, sqlite3
from pathlib import Path
from fastapi.testclient import TestClient
from cockpit.app import make_app, ROOT

MANIFEST = json.loads((ROOT / "data" / "injected_manifest.json").read_text())
client = TestClient(make_app())

def found(rule):
    rows = client.get(f"/api/exceptions?rule={rule}&limit=1000").json()
    return {r["order_id"] for r in rows}

def quarantined_orders():
    return {json.loads(q["row_json"])["order_id"] for q in client.get("/api/quarantine").json()}

def test_amount_mismatch_recall():
    planted = set(MANIFEST["amount_mismatch"]) - quarantined_orders()
    assert planted <= found("INVOICE_MISMATCH")

def test_no_invoice_recall():
    planted = set(MANIFEST["missing_invoice"]) - quarantined_orders()
    assert planted <= found("NO_INVOICE")

def test_late_shipments_recall():
    planted = set(MANIFEST["late_shipment"]) - quarantined_orders()
    assert planted <= found("LATE_SHIPMENT")

def test_no_false_alarms_on_clean_invoices():
    assert not (found("INVOICE_MISMATCH") - set(MANIFEST["amount_mismatch"]))

def test_bad_rows_quarantined_not_loaded():
    q = client.get("/api/quarantine").json()
    reasons = {r["reason"] for r in q}
    assert "duplicate order_id" in reasons
    assert len(q) >= len(MANIFEST["duplicate_order"])

def test_workflow_assign_resolve_audit():
    ex = client.get("/api/exceptions?status=open").json()[0]
    eid = ex["id"]
    r = client.post(f"/api/exceptions/{eid}/assign", json={"assignee": "asha", "actor": "lead"})
    assert r.json()["status"] == "assigned"
    assert client.post(f"/api/exceptions/{eid}/resolve", json={"note": " ", "actor": "asha"}).status_code == 422
    r = client.post(f"/api/exceptions/{eid}/resolve", json={"note": "Called carrier", "actor": "asha"})
    assert r.json()["status"] == "resolved"
    assert client.post(f"/api/exceptions/{eid}/assign", json={"assignee": "x", "actor": "y"}).status_code == 409
    actions = [a["action"] for a in client.get(f"/api/audit?exception_id={eid}").json()]
    assert actions == ["detected", "assigned", "resolved"]

def test_rerun_keeps_resolved_status():
    import sqlite3
    from datetime import date
    from cockpit import ingest, rules
    conn = sqlite3.connect(":memory:")
    ingest.load(conn, ROOT / "data")
    first = rules.run(conn, date(2026, 12, 1))
    conn.execute("UPDATE exceptions SET status='resolved' WHERE id=1")
    second = rules.run(conn, date(2026, 12, 1))
    assert sum(first.values()) > 0 and sum(second.values()) == 0
    assert conn.execute("SELECT status FROM exceptions WHERE id=1").fetchone()[0] == "resolved"

def test_no_shipment_has_no_false_alarms():
    assert found("NO_SHIPMENT") <= set(MANIFEST["missing_shipment"])
