"""Print the data-quality report as markdown (written to docs/data_quality_report.md)."""
import sqlite3, sys
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from cockpit import ingest, rules

root = Path(__file__).resolve().parent.parent
conn = sqlite3.connect(":memory:")
rep = ingest.load(conn, root / "data")
det = rules.run(conn, date(2026, 12, 1))
out = ["# Data-quality report (synthetic Northwind Freight data)", "",
       "| File | Rows read | Rows loaded |", "|---|---|---|"]
for k in rep["rows_read"]:
    out.append(f"| {k}.csv | {rep['rows_read'][k]} | {rep['rows_loaded'][k]} |")
out += ["", "## Cleaning", f"- customer_id trimmed/uppercased on {rep['fixed']['trimmed_or_uppercased_customer_id']} order rows", "",
        "## Quarantined orders (not loaded)"]
out += [f"- {r}: {n}" for r, n in rep["quarantined"].items()]
out += ["", "## Rules applied"] + [f"- {r}" for r in rep["rules_applied"]]
out += ["", "## Exceptions detected on the cleaned data"] + [f"- {r}: {n}" for r, n in det.items()]
out.append(f"- **Total: {sum(det.values())}**")
print("\n".join(out))
