"""Generate messy synthetic order, shipment and invoice CSVs for a fictional
logistics client (Northwind Freight). Seeded so results are reproducible.
Injected problems are listed in data/injected_manifest.json so tests can
check that the rules find what was planted."""
import csv, json, random, sys
from datetime import date, timedelta
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data"
random.seed(42)
TODAY = date(2026, 12, 1)
N = 400
customers = [f"CUST-{i:03d}" for i in range(1, 31)]
manifest = {k: [] for k in ["late_shipment", "missing_shipment", "amount_mismatch",
                            "missing_invoice", "duplicate_order", "bad_data"]}
orders, shipments, invoices = [], [], []
for i in range(1, N + 1):
    oid = f"ORD-{i:05d}"
    od = TODAY - timedelta(days=random.randint(5, 60))
    promised = od + timedelta(days=random.randint(3, 7))
    amount = round(random.uniform(120, 9000), 2)
    orders.append({"order_id": oid, "customer_id": random.choice(customers),
                   "order_date": od.isoformat(), "promised_date": promised.isoformat(),
                   "amount": f"{amount:.2f}"})
    r = random.random()
    # shipment
    if r < 0.05:
        manifest["missing_shipment"].append(oid)
    else:
        delay = random.choice([0, 0, 0, -1, 1]) if r > 0.15 else random.randint(3, 12)
        delivered = promised + timedelta(days=delay)
        if delivered > TODAY:
            delivered = None  # still in transit
        if delay >= 3 and delivered is not None:
            manifest["late_shipment"].append(oid)
        shipments.append({"shipment_id": f"SHP-{i:05d}", "order_id": oid,
                          "carrier": random.choice(["BlueDart", "Delhivery", "DTDC", "Gati"]),
                          "delivered_date": delivered.isoformat() if delivered else ""})
    # invoice
    r2 = random.random()
    if r2 < 0.04:
        manifest["missing_invoice"].append(oid)
    else:
        inv_amt = amount
        if r2 < 0.12:
            inv_amt = round(amount * random.choice([0.9, 1.1, 1.05]), 2)
            manifest["amount_mismatch"].append(oid)
        invoices.append({"invoice_id": f"INV-{i:05d}", "order_id": oid,
                         "invoice_amount": f"{inv_amt:.2f}",
                         "invoice_date": (od + timedelta(days=1)).isoformat()})

# duplicates: re-submitted orders
for o in random.sample(orders, 8):
    orders.append(dict(o))
    manifest["duplicate_order"].append(o["order_id"])
# bad data: blank customer, negative amount, unparseable date, messy casing
for o in random.sample(orders[:N], 6):
    kind = random.choice(["blank_customer", "neg_amount", "bad_date"])
    if kind == "blank_customer":
        o["customer_id"] = ""
    elif kind == "neg_amount":
        o["amount"] = "-" + o["amount"]
    else:
        o["promised_date"] = "31/13/2026"
    manifest["bad_data"].append(o["order_id"])
for o in random.sample(orders, 20):
    o["customer_id"] = " " + o["customer_id"].lower() + " "  # fixable whitespace/case

def write(name, rows):
    with open(OUT / name, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader(); w.writerows(rows)

write("orders.csv", orders); write("shipments.csv", shipments); write("invoices.csv", invoices)
manifest = {k: sorted(set(v)) for k, v in manifest.items()}
(OUT / "injected_manifest.json").write_text(json.dumps(manifest, indent=2))
print({k: len(v) for k, v in manifest.items()}, "orders:", len(orders))
