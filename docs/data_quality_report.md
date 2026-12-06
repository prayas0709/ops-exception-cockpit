# Data-quality report (synthetic Northwind Freight data)

| File | Rows read | Rows loaded |
|---|---|---|
| orders.csv | 408 | 394 |
| shipments.csv | 376 | 376 |
| invoices.csv | 386 | 386 |

## Cleaning
- customer_id trimmed/uppercased on 20 order rows

## Quarantined orders (not loaded)
- unparseable date: 2
- blank customer_id: 2
- non-positive amount: 2
- duplicate order_id: 8

## Rules applied
- customer_id trimmed and uppercased
- order quarantined if customer_id blank
- order quarantined if amount <= 0
- order quarantined if dates unparseable
- duplicate order_id: first row kept, later rows quarantined

## Exceptions detected on the cleaned data
- LATE_SHIPMENT: 36
- NO_SHIPMENT: 24
- INVOICE_MISMATCH: 35
- NO_INVOICE: 14
- **Total: 109**
