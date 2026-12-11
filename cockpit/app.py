import os, sqlite3
from datetime import date
from pathlib import Path
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
from . import ingest, rules

ROOT = Path(__file__).resolve().parent.parent
TODAY = date.fromisoformat(os.environ.get("COCKPIT_TODAY", "2026-12-01"))

def make_app(db_path=":memory:", data_dir: Path = ROOT / "data") -> FastAPI:
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    quality = ingest.load(conn, data_dir)
    detected = rules.run(conn, TODAY)
    app = FastAPI(title="Ops Exception Cockpit")

    class Assign(BaseModel):
        assignee: str
        actor: str
    class Resolve(BaseModel):
        note: str
        actor: str

    def _get(eid):
        row = conn.execute("SELECT * FROM exceptions WHERE id=?", (eid,)).fetchone()
        if not row:
            raise HTTPException(404, "exception not found")
        return row

    @app.get("/api/exceptions")
    def list_exceptions(status: str | None = None, rule: str | None = None,
                        severity: str | None = None, limit: int = Query(200, le=1000)):
        q, args = "SELECT * FROM exceptions WHERE 1=1", []
        for col, val in (("status", status), ("rule", rule), ("severity", severity)):
            if val:
                q += f" AND {col}=?"; args.append(val)
        q += " ORDER BY CASE severity WHEN 'high' THEN 0 ELSE 1 END, id LIMIT ?"
        return [dict(r) for r in conn.execute(q, (*args, limit))]

    @app.post("/api/exceptions/{eid}/assign")
    def assign(eid: int, body: Assign):
        ex = _get(eid)
        if ex["status"] == "resolved":
            raise HTTPException(409, "already resolved")
        conn.execute("UPDATE exceptions SET assignee=?, status='assigned' WHERE id=?", (body.assignee, eid))
        conn.execute("INSERT INTO audit_log(exception_id,actor,action,detail) VALUES(?,?,?,?)",
                     (eid, body.actor, "assigned", body.assignee))
        conn.commit()
        return dict(_get(eid))

    @app.post("/api/exceptions/{eid}/resolve")
    def resolve(eid: int, body: Resolve):
        ex = _get(eid)
        if ex["status"] == "resolved":
            raise HTTPException(409, "already resolved")
        if not body.note.strip():
            raise HTTPException(422, "resolution note required")
        conn.execute("UPDATE exceptions SET status='resolved', resolution_note=? WHERE id=?", (body.note, eid))
        conn.execute("INSERT INTO audit_log(exception_id,actor,action,detail) VALUES(?,?,?,?)",
                     (eid, body.actor, "resolved", body.note))
        conn.commit()
        return dict(_get(eid))

    @app.get("/api/audit")
    def audit(exception_id: int | None = None, limit: int = 100):
        if exception_id:
            cur = conn.execute("SELECT * FROM audit_log WHERE exception_id=? ORDER BY id", (exception_id,))
        else:
            cur = conn.execute("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", (limit,))
        return [dict(r) for r in cur]

    @app.get("/api/stats")
    def stats():
        by = lambda col: {r[0]: r[1] for r in conn.execute(f"SELECT {col},COUNT(*) FROM exceptions GROUP BY {col}")}
        return {"by_status": by("status"), "by_rule": by("rule"), "by_severity": by("severity"),
                "detected_on_load": detected, "data_quality": quality}

    @app.get("/api/quarantine")
    def quarantine():
        return [dict(r) for r in conn.execute("SELECT * FROM quarantine")]

    @app.get("/")
    def index():
        return FileResponse(ROOT / "web" / "index.html")

    @app.get("/app.js")
    def app_bundle():
        # The front end is compiled ahead of time; only the bundle is served.
        return FileResponse(ROOT / "web" / "app.js", media_type="application/javascript")
    return app

app = make_app(os.environ.get("COCKPIT_DB", ":memory:"))
