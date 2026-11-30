/// <reference types="vite/client" />
import { useState } from 'react';
import type { WorkItem, Status } from '@ges/core';
type Row = WorkItem & { version: number };
export function DatabaseLab() {
  const local = import.meta.env.DEV;
  const [rows,setRows] = useState<Row[]>([]);
  const [id,setId] = useState('W-101');
  const [status,setStatus] = useState<Status>('active');
  const [busy,setBusy] = useState(false);
  const [output,setOutput] = useState('Load the database to begin.');
  const selected = rows.find(row => row.id === id);
  async function send(action: 'load' | 'change' | 'audit') {
    if (!local || busy || (action === 'change' && !selected)) return;
    setBusy(true);
    setOutput('Loading database response…');
    try {
      const path = action === 'load' ? '/api/db/items' : `/api/db/items/${id}${action === 'audit' ? '/audit' : ''}`;
      const response = await fetch(path, { method: action === 'change' ? 'PATCH' : 'GET', headers: { authorization: action === 'change' ? 'Bearer demo-operator' : 'Bearer demo-reader', ...(action === 'change' ? {'content-type':'application/json'} : {}) }, body: action === 'change' ? JSON.stringify({status,version:selected?.version}) : undefined, signal: AbortSignal.timeout(5000) });
      const data = await response.json();
      setOutput(`HTTP ${response.status}\n${JSON.stringify(data,null,2)}`);
      if (response.ok && action === 'load') setRows(data.items);
      if (response.ok && action === 'change') setRows(previous => previous.map(row => row.id === id ? data.item : row));
    } catch { setOutput('Database API unavailable. Start the local database and API in database mode.'); }
    finally { setBusy(false); }
  }
  return <section id="database" className="module-section" aria-labelledby="db-heading">
    <div className="intro"><p className="eyebrow">DEMONSTRATION 04</p><h2 id="db-heading">Database &amp; persistence</h2><p>Explore relational constraints, parameterized queries, transactional audit history and version-based conflict detection.</p></div>
    <section className="panel"><div className="panel-title"><h3>Persistent work items</h3><span>{local ? 'Local PostgreSQL mode (requires API)' : 'Static architecture preview'}</span></div>
      {!local && <p>The public preview does not connect to a database. Run the local setup documented in the repository to exercise real transactions.</p>}
      <div className="workflow-controls"><label>Record<select aria-label="Record" value={id} disabled={!local||busy} onChange={e=>setId(e.target.value)}>{(rows.length ? rows.map(row=>row.id) : ['W-101']).map(item=><option key={item}>{item}</option>)}</select></label><label>New status<select aria-label="New status" value={status} disabled={!local||busy} onChange={e=>setStatus(e.target.value as Status)}><option value="active">Active</option><option value="queued">Queued</option><option value="resolved">Resolved</option></select></label></div>
      <p>Current version: {selected?.version ?? 'not loaded'}</p><div className="workflow-controls"><button disabled={!local||busy} onClick={()=>void send('load')}>Load records</button><button disabled={!local||busy||!selected} onClick={()=>void send('change')}>Save status</button><button disabled={!local||busy} onClick={()=>void send('audit')}>Read audit history</button></div>
      <p>Each accepted write increments the version and records an audit event in the same transaction. A stale version returns HTTP 409.</p><pre className="api-output" aria-live="polite">{output}</pre>
    </section></section>;
}
