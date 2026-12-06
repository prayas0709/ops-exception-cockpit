"""Exception rules. Each rule is a SQL query returning (order_id, severity, detail).
Rules are data, so adding one for a new client is a few lines."""
import sqlite3
from datetime import date

LATE_DAYS = 3          # delivered this many days after the promise counts as late
AMOUNT_TOLERANCE = 0.01  # relative; 1% invoice vs order difference is ignored

def rules(today: date):
    t = today.isoformat()
    return {
        "LATE_SHIPMENT": f"""
          SELECT o.order_id, CASE WHEN julianday(COALESCE(s.delivered_date,'{t}'))-julianday(o.promised_date)>=7
                 THEN 'high' ELSE 'medium' END,
                 'Delivered/aging '||CAST(julianday(COALESCE(s.delivered_date,'{t}'))-julianday(o.promised_date) AS INT)
                 ||' days past promise ('||o.promised_date||')'
          FROM orders o JOIN shipments s ON s.order_id=o.order_id
          WHERE julianday(COALESCE(s.delivered_date,'{t}'))-julianday(o.promised_date)>={LATE_DAYS}""",
        "NO_SHIPMENT": f"""
          SELECT o.order_id, 'high', 'No shipment record, promised '||o.promised_date
          FROM orders o LEFT JOIN shipments s ON s.order_id=o.order_id
          WHERE s.order_id IS NULL AND o.promised_date<'{t}'""",
        "INVOICE_MISMATCH": f"""
          SELECT o.order_id, 'high', 'Invoice '||i.invoice_amount||' vs order '||o.amount
          FROM orders o JOIN invoices i ON i.order_id=o.order_id
          WHERE ABS(i.invoice_amount-o.amount)>o.amount*{AMOUNT_TOLERANCE}""",
        "NO_INVOICE": """
          SELECT o.order_id, 'medium', 'Order has no invoice'
          FROM orders o LEFT JOIN invoices i ON i.order_id=o.order_id
          WHERE i.order_id IS NULL""",
    }

def run(conn: sqlite3.Connection, today: date) -> dict:
    """Insert new exceptions; existing ones (any status) are left alone, so
    re-running never reopens resolved work or loses assignments."""
    counts = {}
    for rule, sql in rules(today).items():
        n = 0
        for order_id, sev, detail in conn.execute(sql).fetchall():
            cur = conn.execute(
                "INSERT OR IGNORE INTO exceptions(order_id,rule,severity,detail) VALUES(?,?,?,?)",
                (order_id, rule, sev, detail))
            if cur.rowcount:
                n += 1
                conn.execute("INSERT INTO audit_log(exception_id,actor,action,detail) "
                             "VALUES(?,?,?,?)", (cur.lastrowid, "system", "detected", rule))
        counts[rule] = n
    # duplicates and bad rows live in quarantine; surface them as exceptions too
    conn.commit()
    return counts
