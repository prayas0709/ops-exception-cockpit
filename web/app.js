const {
  useState,
  useEffect,
  useCallback
} = React;
const api = (p, o) => fetch(p, o).then(r => r.ok ? r.json() : r.json().then(e => Promise.reject(e.detail || "Error")));
const post = (p, b) => api(p, {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify(b)
});
const NAMES = {
  LATE_SHIPMENT: "Late shipment",
  NO_SHIPMENT: "No shipment",
  INVOICE_MISMATCH: "Invoice mismatch",
  NO_INVOICE: "No invoice"
};
function Detail({
  ex,
  onClose,
  onDone
}) {
  const [who, setWho] = useState("");
  const [note, setNote] = useState("");
  const [actor, setActor] = useState("ops-lead");
  const [hist, setHist] = useState([]);
  const [err, setErr] = useState("");
  useEffect(() => {
    api("/api/audit?exception_id=" + ex.id).then(setHist);
  }, [ex.id, ex.status]);
  const run = (p, b) => post(`/api/exceptions/${ex.id}/${p}`, {
    actor,
    ...b
  }).then(onDone).catch(e => setErr(String(e)));
  return /*#__PURE__*/React.createElement("div", {
    className: "modal",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", {
    className: "box",
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("h3", null, ex.order_id, " ", /*#__PURE__*/React.createElement("span", {
    className: "pill " + ex.severity
  }, ex.severity)), /*#__PURE__*/React.createElement("div", null, NAMES[ex.rule], ": ", ex.detail), /*#__PURE__*/React.createElement("ul", {
    className: "hist"
  }, hist.map(h => /*#__PURE__*/React.createElement("li", {
    key: h.id
  }, h.at, " \xB7 ", /*#__PURE__*/React.createElement("b", null, h.actor), " ", h.action, h.detail ? ` (${h.detail})` : ""))), ex.status !== "resolved" && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("label", null, "Your name (recorded in the audit log)"), /*#__PURE__*/React.createElement("input", {
    value: actor,
    onChange: e => setActor(e.target.value)
  }), /*#__PURE__*/React.createElement("label", null, "Assign to"), /*#__PURE__*/React.createElement("div", {
    className: "bar"
  }, /*#__PURE__*/React.createElement("input", {
    style: {
      flex: 1
    },
    placeholder: "e.g. asha",
    value: who,
    onChange: e => setWho(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    disabled: !who,
    onClick: () => run("assign", {
      assignee: who
    })
  }, "Assign")), /*#__PURE__*/React.createElement("label", null, "Resolution note (required)"), /*#__PURE__*/React.createElement("input", {
    placeholder: "What did you do?",
    value: note,
    onChange: e => setNote(e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    className: "bar",
    style: {
      marginTop: 14
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "p",
    disabled: !note.trim(),
    onClick: () => run("resolve", {
      note
    })
  }, "Mark resolved"), /*#__PURE__*/React.createElement("button", {
    onClick: onClose
  }, "Close"))), ex.status === "resolved" && /*#__PURE__*/React.createElement("div", {
    className: "bar"
  }, /*#__PURE__*/React.createElement("span", {
    className: "pill resolved"
  }, "Resolved: ", ex.resolution_note), /*#__PURE__*/React.createElement("button", {
    onClick: onClose
  }, "Close")), err && /*#__PURE__*/React.createElement("div", {
    style: {
      color: "var(--hi)"
    }
  }, err)));
}
function App() {
  const [tab, setTab] = useState("exceptions");
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState({
    status: "",
    rule: "",
    severity: ""
  });
  const [sel, setSel] = useState(null);
  const [quar, setQuar] = useState([]);
  const load = useCallback(() => {
    const qs = Object.entries(q).filter(([, v]) => v).map(([k, v]) => k + "=" + v).join("&");
    api("/api/exceptions?limit=1000&" + qs).then(setRows);
    api("/api/stats").then(setStats);
    api("/api/quarantine").then(setQuar);
  }, [q]);
  useEffect(load, [load]);
  const bs = stats ? stats.by_status : {};
  const bv = stats ? stats.by_severity : {};
  const kpi = (label, n, f) => /*#__PURE__*/React.createElement("div", {
    className: "kpi" + (q.status === f ? " on" : ""),
    onClick: () => setQ({
      ...q,
      status: f === q.status ? "" : f
    })
  }, /*#__PURE__*/React.createElement("b", null, n || 0), /*#__PURE__*/React.createElement("small", null, label));
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("header", null, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", null, "Ops ", /*#__PURE__*/React.createElement("span", null, "Exception Cockpit")), /*#__PURE__*/React.createElement("div", {
    className: "sub"
  }, "Northwind Freight (synthetic data) \xB7 orders vs shipments vs invoices")), /*#__PURE__*/React.createElement("div", {
    className: "tabs bar"
  }, ["exceptions", "data quality", "quarantine"].map(t => /*#__PURE__*/React.createElement("button", {
    key: t,
    className: tab === t ? "on" : "",
    onClick: () => setTab(t)
  }, t)))), /*#__PURE__*/React.createElement("main", null, tab === "exceptions" && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "kpis"
  }, kpi("Open", bs.open, "open"), kpi("Assigned", bs.assigned, "assigned"), kpi("Resolved", bs.resolved, "resolved"), /*#__PURE__*/React.createElement("div", {
    className: "kpi"
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      color: "var(--hi)"
    }
  }, bv.high || 0), /*#__PURE__*/React.createElement("small", null, "High severity"))), /*#__PURE__*/React.createElement("div", {
    className: "bar"
  }, /*#__PURE__*/React.createElement("select", {
    value: q.rule,
    onChange: e => setQ({
      ...q,
      rule: e.target.value
    })
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "All issue types"), Object.entries(NAMES).map(([k, v]) => /*#__PURE__*/React.createElement("option", {
    key: k,
    value: k
  }, v))), /*#__PURE__*/React.createElement("select", {
    value: q.severity,
    onChange: e => setQ({
      ...q,
      severity: e.target.value
    })
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Any severity"), /*#__PURE__*/React.createElement("option", null, "high"), /*#__PURE__*/React.createElement("option", null, "medium")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setQ({
      status: "",
      rule: "",
      severity: ""
    })
  }, "Clear filters"), /*#__PURE__*/React.createElement("span", {
    className: "sub"
  }, rows.length, " shown. Click a row to assign or resolve.")), rows.length ? /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Order"), /*#__PURE__*/React.createElement("th", null, "Issue"), /*#__PURE__*/React.createElement("th", null, "Severity"), /*#__PURE__*/React.createElement("th", null, "Status"), /*#__PURE__*/React.createElement("th", null, "Assignee"), /*#__PURE__*/React.createElement("th", null, "Detail"))), /*#__PURE__*/React.createElement("tbody", null, rows.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r.id,
    style: {
      cursor: "pointer"
    },
    onClick: () => setSel(r)
  }, /*#__PURE__*/React.createElement("td", null, r.order_id), /*#__PURE__*/React.createElement("td", null, NAMES[r.rule]), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
    className: "pill " + r.severity
  }, r.severity)), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
    className: "pill " + r.status
  }, r.status)), /*#__PURE__*/React.createElement("td", null, r.assignee || "-"), /*#__PURE__*/React.createElement("td", null, r.detail))))) : /*#__PURE__*/React.createElement("div", {
    className: "empty"
  }, "Nothing matches these filters.")), tab === "data quality" && stats && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", null, "What the loader did"), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "File"), /*#__PURE__*/React.createElement("th", null, "Rows read"), /*#__PURE__*/React.createElement("th", null, "Rows loaded"))), /*#__PURE__*/React.createElement("tbody", null, Object.keys(stats.data_quality.rows_read).map(k => /*#__PURE__*/React.createElement("tr", {
    key: k
  }, /*#__PURE__*/React.createElement("td", null, k, ".csv"), /*#__PURE__*/React.createElement("td", null, stats.data_quality.rows_read[k]), /*#__PURE__*/React.createElement("td", null, stats.data_quality.rows_loaded[k]))))), /*#__PURE__*/React.createElement("h3", null, "Cleaning rules"), /*#__PURE__*/React.createElement("ul", null, stats.data_quality.rules_applied.map(r => /*#__PURE__*/React.createElement("li", {
    key: r
  }, r))), /*#__PURE__*/React.createElement("h3", null, "Quarantined"), /*#__PURE__*/React.createElement("ul", null, Object.entries(stats.data_quality.quarantined).map(([k, v]) => /*#__PURE__*/React.createElement("li", {
    key: k
  }, k, ": ", v)))), tab === "quarantine" && (quar.length ? /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Reason"), /*#__PURE__*/React.createElement("th", null, "Row"))), /*#__PURE__*/React.createElement("tbody", null, quar.map(x => /*#__PURE__*/React.createElement("tr", {
    key: x.id
  }, /*#__PURE__*/React.createElement("td", null, x.reason), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("code", null, x.row_json)))))) : /*#__PURE__*/React.createElement("div", {
    className: "empty"
  }, "No quarantined rows."))), sel && /*#__PURE__*/React.createElement(Detail, {
    ex: sel,
    onClose: () => setSel(null),
    onDone: u => {
      setSel(u);
      load();
    }
  }));
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(App, null));
