# Client discovery (fictional: Northwind Freight)

Written as the one-pager I would bring to a first client call. The answers below are assumptions for this portfolio project, marked as such.

## Questions to ask
1. Who works the exception queue today, and how many orders a day does each person check?
2. What counts as "late": any miss of the promised date, or only past a grace period? (Assumed: 3+ days.)
3. How do you handle partial shipments and split invoices? (Assumed: out of scope for v1, one shipment and one invoice per order.)
4. What invoice difference is acceptable? (Assumed: 1%.)
5. Where do orders, shipments and invoices live, and can we get a nightly export or API access?
6. Who is allowed to close an exception, and what proof do you need?
7. What does a missed exception cost you today (credits, churn, rework)?

## Success measures to agree up front
- Share of true exceptions caught (measured against a sample the team has already reviewed by hand).
- Time from detection to resolution.
- Hours per week the team spends on manual reconciliation.

## Risks
Dirty customer IDs across systems, undocumented business rules, and exports that change format without notice.
