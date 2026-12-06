-- Written to run on SQLite for the demo; types and constraints are plain SQL
-- and port to Postgres with SERIAL/TIMESTAMPTZ swaps (see docs/architecture.md).
CREATE TABLE IF NOT EXISTS orders (
  order_id TEXT PRIMARY KEY, customer_id TEXT NOT NULL,
  order_date TEXT NOT NULL, promised_date TEXT NOT NULL, amount REAL NOT NULL);
CREATE TABLE IF NOT EXISTS shipments (
  shipment_id TEXT PRIMARY KEY, order_id TEXT NOT NULL, carrier TEXT, delivered_date TEXT);
CREATE TABLE IF NOT EXISTS invoices (
  invoice_id TEXT PRIMARY KEY, order_id TEXT NOT NULL, invoice_amount REAL NOT NULL, invoice_date TEXT);
CREATE TABLE IF NOT EXISTS quarantine (
  id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL, row_json TEXT NOT NULL, reason TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS exceptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL, rule TEXT NOT NULL, severity TEXT NOT NULL, detail TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','assigned','resolved')),
  assignee TEXT, resolution_note TEXT,
  UNIQUE (order_id, rule));
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, exception_id INTEGER, actor TEXT NOT NULL,
  action TEXT NOT NULL, detail TEXT, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
