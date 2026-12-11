const {useState,useEffect,useCallback}=React;
const api=(p,o)=>fetch(p,o).then(r=>r.ok?r.json():r.json().then(e=>Promise.reject(e.detail||"Error")));
const post=(p,b)=>api(p,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});
const NAMES={LATE_SHIPMENT:"Late shipment",NO_SHIPMENT:"No shipment",INVOICE_MISMATCH:"Invoice mismatch",NO_INVOICE:"No invoice"};
function Detail({ex,onClose,onDone}){
  const [who,setWho]=useState("");const [note,setNote]=useState("");const [actor,setActor]=useState("ops-lead");
  const [hist,setHist]=useState([]);const [err,setErr]=useState("");
  useEffect(()=>{api("/api/audit?exception_id="+ex.id).then(setHist)},[ex.id,ex.status]);
  const run=(p,b)=>post(`/api/exceptions/${ex.id}/${p}`,{actor,...b}).then(onDone).catch(e=>setErr(String(e)));
  return <div className="modal" onClick={onClose}><div className="box" onClick={e=>e.stopPropagation()}>
    <h3>{ex.order_id} <span className={"pill "+ex.severity}>{ex.severity}</span></h3>
    <div>{NAMES[ex.rule]}: {ex.detail}</div>
    <ul className="hist">{hist.map(h=><li key={h.id}>{h.at} · <b>{h.actor}</b> {h.action}{h.detail?` (${h.detail})`:""}</li>)}</ul>
    {ex.status!=="resolved"&&<>
      <label>Your name (recorded in the audit log)</label><input value={actor} onChange={e=>setActor(e.target.value)}/>
      <label>Assign to</label><div className="bar"><input style={{flex:1}} placeholder="e.g. asha" value={who} onChange={e=>setWho(e.target.value)}/>
      <button disabled={!who} onClick={()=>run("assign",{assignee:who})}>Assign</button></div>
      <label>Resolution note (required)</label><input placeholder="What did you do?" value={note} onChange={e=>setNote(e.target.value)}/>
      <div className="bar" style={{marginTop:14}}><button className="p" disabled={!note.trim()} onClick={()=>run("resolve",{note})}>Mark resolved</button>
      <button onClick={onClose}>Close</button></div></>}
    {ex.status==="resolved"&&<div className="bar"><span className="pill resolved">Resolved: {ex.resolution_note}</span><button onClick={onClose}>Close</button></div>}
    {err&&<div style={{color:"var(--hi)"}}>{err}</div>}
  </div></div>;
}
function App(){
  const [tab,setTab]=useState("exceptions");const [rows,setRows]=useState([]);const [stats,setStats]=useState(null);
  const [q,setQ]=useState({status:"",rule:"",severity:""});const [sel,setSel]=useState(null);const [quar,setQuar]=useState([]);
  const load=useCallback(()=>{
    const qs=Object.entries(q).filter(([,v])=>v).map(([k,v])=>k+"="+v).join("&");
    api("/api/exceptions?limit=1000&"+qs).then(setRows);api("/api/stats").then(setStats);api("/api/quarantine").then(setQuar);
  },[q]);
  useEffect(load,[load]);
  const bs=stats?stats.by_status:{};const bv=stats?stats.by_severity:{};
  const kpi=(label,n,f)=><div className={"kpi"+(q.status===f?" on":"")} onClick={()=>setQ({...q,status:f===q.status?"":f})}><b>{n||0}</b><small>{label}</small></div>;
  return <><header><div><h1>Ops <span>Exception Cockpit</span></h1><div className="sub">Northwind Freight (synthetic data) · orders vs shipments vs invoices</div></div>
    <div className="tabs bar">{["exceptions","data quality","quarantine"].map(t=><button key={t} className={tab===t?"on":""} onClick={()=>setTab(t)}>{t}</button>)}</div></header>
  <main>
  {tab==="exceptions"&&<>
    <div className="kpis">{kpi("Open",bs.open,"open")}{kpi("Assigned",bs.assigned,"assigned")}{kpi("Resolved",bs.resolved,"resolved")}
      <div className="kpi"><b style={{color:"var(--hi)"}}>{bv.high||0}</b><small>High severity</small></div></div>
    <div className="bar"><select value={q.rule} onChange={e=>setQ({...q,rule:e.target.value})}><option value="">All issue types</option>{Object.entries(NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      <select value={q.severity} onChange={e=>setQ({...q,severity:e.target.value})}><option value="">Any severity</option><option>high</option><option>medium</option></select>
      <button onClick={()=>setQ({status:"",rule:"",severity:""})}>Clear filters</button><span className="sub">{rows.length} shown. Click a row to assign or resolve.</span></div>
    {rows.length?<table><thead><tr><th>Order</th><th>Issue</th><th>Severity</th><th>Status</th><th>Assignee</th><th>Detail</th></tr></thead><tbody>
      {rows.map(r=><tr key={r.id} style={{cursor:"pointer"}} onClick={()=>setSel(r)}><td>{r.order_id}</td><td>{NAMES[r.rule]}</td>
      <td><span className={"pill "+r.severity}>{r.severity}</span></td><td><span className={"pill "+r.status}>{r.status}</span></td><td>{r.assignee||"-"}</td><td>{r.detail}</td></tr>)}</tbody></table>
    :<div className="empty">Nothing matches these filters.</div>}</>}
  {tab==="data quality"&&stats&&<><h2>What the loader did</h2>
    <table><thead><tr><th>File</th><th>Rows read</th><th>Rows loaded</th></tr></thead><tbody>
    {Object.keys(stats.data_quality.rows_read).map(k=><tr key={k}><td>{k}.csv</td><td>{stats.data_quality.rows_read[k]}</td><td>{stats.data_quality.rows_loaded[k]}</td></tr>)}</tbody></table>
    <h3>Cleaning rules</h3><ul>{stats.data_quality.rules_applied.map(r=><li key={r}>{r}</li>)}</ul>
    <h3>Quarantined</h3><ul>{Object.entries(stats.data_quality.quarantined).map(([k,v])=><li key={k}>{k}: {v}</li>)}</ul></>}
  {tab==="quarantine"&&(quar.length?<table><thead><tr><th>Reason</th><th>Row</th></tr></thead><tbody>{quar.map(x=><tr key={x.id}><td>{x.reason}</td><td><code>{x.row_json}</code></td></tr>)}</tbody></table>:<div className="empty">No quarantined rows.</div>)}
  </main>
  {sel&&<Detail ex={sel} onClose={()=>setSel(null)} onDone={u=>{setSel(u);load()}}/>}</>;
}
ReactDOM.createRoot(document.getElementById("root")).render(<App/>);
