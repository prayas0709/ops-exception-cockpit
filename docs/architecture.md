# Architecture

```
CSV files -> ingest.py (clean, quarantine) -> SQLite tables
                                   |
                         rules.py (SQL per rule) -> exceptions table
                                   |
                  FastAPI (app.py) <-> React page (web/index.html)
                                   |
                              audit_log table
```

## Decisions and why

- **Rules are SQL strings in a dict.** A new client usually means new rules. Keeping them as data makes that a few lines, and each rule can be tested against the database directly.
- **Unique (order_id, rule) on exceptions + INSERT OR IGNORE.** Detection can run on every new file without creating duplicates or reopening resolved items.
- **Quarantine, not delete.** Staff can see what was rejected and why. Silent drops are how ops tools lose trust.
- **Resolution note is required** at the API, not just the UI, so the audit trail can't be skipped.
- **Severity is a plain function of the rule and how late.** Simple enough to explain to a client in one sentence.
- **SQLite for the demo** so anyone can clone and run it. The schema avoids vendor features.
- **No-build React page.** Fewer moving parts for a demo. A real rollout would move to a proper frontend build.

## What I would change for production

Auth and roles, Postgres, scheduled ingest from the client's real systems, notifications, pagination, and per-client rule configuration in a table rather than code.
