"""Load the three CSVs, clean what is safely fixable, quarantine what is not,
and return a data-quality report."""
import csv, json, sqlite3
from datetime import date
from pathlib import Path

def _date(s):
    try:
        return date.fromisoformat((s or "").strip()).isoformat()
    except ValueError:
        return None

def _read(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))

def load(conn: sqlite3.Connection, data_dir: Path) -> dict:
    conn.executescript((Path(__file__).parent / "schema.sql").read_text())
    for t in ("orders", "shipments", "invoices", "quarantine"):
        conn.execute(f"DELETE FROM {t}")
    rep = {"rows_read": {}, "rows_loaded": {}, "fixed": {"trimmed_or_uppercased_customer_id": 0},
           "quarantined": {}, "rules_applied": [
               "customer_id trimmed and uppercased",
               "order quarantined if customer_id blank",
               "order quarantined if amount <= 0",
               "order quarantined if dates unparseable",
               "duplicate order_id: first row kept, later rows quarantined"]}
    seen = set()
    orders = _read(data_dir / "orders.csv")
    rep["rows_read"]["orders"] = len(orders)
    loaded = 0
    for r in orders:
        cid = (r["customer_id"] or "").strip().upper()
        if cid != r["customer_id"]:
            rep["fixed"]["trimmed_or_uppercased_customer_id"] += 1
        reason = None
        amount = None
        try:
            amount = float(r["amount"])
        except ValueError:
            reason = "amount not numeric"
        if not cid:
            reason = "blank customer_id"
        elif amount is not None and amount <= 0:
            reason = "non-positive amount"
        elif not _date(r["order_date"]) or not _date(r["promised_date"]):
            reason = "unparseable date"
        elif r["order_id"] in seen:
            reason = "duplicate order_id"
        if reason:
            conn.execute("INSERT INTO quarantine(source,row_json,reason) VALUES('orders',?,?)",
                         (json.dumps(r), reason))
            rep["quarantined"][reason] = rep["quarantined"].get(reason, 0) + 1
            continue
        seen.add(r["order_id"]); loaded += 1
        conn.execute("INSERT INTO orders VALUES(?,?,?,?,?)",
                     (r["order_id"], cid, _date(r["order_date"]), _date(r["promised_date"]), amount))
    rep["rows_loaded"]["orders"] = loaded
    for name, table, cols in [
        ("shipments", "shipments", ["shipment_id", "order_id", "carrier", "delivered_date"]),
        ("invoices", "invoices", ["invoice_id", "order_id", "invoice_amount", "invoice_date"])]:
        rows = _read(data_dir / f"{name}.csv")
        rep["rows_read"][name] = len(rows)
        for r in rows:
            vals = [r[c] or None for c in cols]
            if name == "invoices":
                vals[2] = float(vals[2])
            conn.execute(f"INSERT INTO {table} VALUES({','.join('?'*len(cols))})", vals)
        rep["rows_loaded"][name] = len(rows)
    conn.commit()
    return rep
