import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { filterItems, sampleItems, summarize, teamBreakdown } from '@ges/core';
import type { Status, Team } from '@ges/core';
import './styles.css';
import { WorkflowLab } from './WorkflowLab';
import { ApiLab } from './ApiLab';
import { DatabaseLab } from './DatabaseLab';
import { IntelligenceLab } from './IntelligenceLab';
function App() {
  const [team, setTeam] = useState<Team | 'all'>('all');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [search, setSearch] = useState('');
  const items = useMemo(() => filterItems(sampleItems, team, status, search), [team,status,search]);
  const stats = summarize(items);
  const groups = (['Platform','Operations','Product'] as const).map(t => ({team:t, ...summarize(items.filter(i=>i.team===t))}));
  return <div className="layout">
    <a className="skip-link" href="#dashboard">Skip to content</a>
    <aside className="sidebar"><div className="brand"><span className="mark" aria-hidden="true">G</span><div>GRIMBYTE<small>SYSTEMS / ENGINEERING</small></div></div><p className="nav-label">SHOWCASE</p><nav aria-label="Demonstrations"><a href="#dashboard" >01 <span>Data dashboard</span></a><a href="#workflow">02 <span>Workflow engine</span></a><a href="#api">03 <span>API &amp; access control</span></a><a href="#database">04 <span>Database &amp; persistence</span></a><a href="#intelligence">05 <span>AI integration</span></a></nav><div className="side-foot">PUBLIC ENGINEERING PORTFOLIO<br/>Local demo / fictional data</div></aside>
    <main id="dashboard" tabIndex={-1}><header className="top"><span>GRIMBYTE / ENGINEERING PORTFOLIO</span><span className="badge">{import.meta.env.DEV ? 'LOCAL DEVELOPMENT' : 'PUBLIC BROWSER DEMO'}</span></header><section className="intro"><p className="eyebrow">DEMONSTRATION 01</p><h1>Engineering dashboard</h1><p>Explore a typed dataset, filter work items and inspect calculated performance metrics. All results are derived locally from fictional data.</p></section>
      <section className="filters" aria-label="Filter work items"><label>Search<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a work item"/></label><label>Team<select aria-label="Team" value={team} onChange={e=>setTeam(e.target.value as Team|'all')}><option value="all">All teams</option><option>Platform</option><option>Operations</option><option>Product</option></select></label><label>Status<select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value as Status|'all')}><option value="all">All statuses</option><option value="resolved">Resolved</option><option value="active">Active</option><option value="queued">Queued</option></select></label><button onClick={()=>{setSearch('');setTeam('all');setStatus('all')}}>Reset filters</button></section>
      <section className="metrics" aria-label="Filtered metrics" aria-live="polite">{[['Work items',stats.total],['Resolved',stats.resolved],['Completion',`${stats.completion}%`],['Estimated hours',stats.hours]].map(([label,value])=><article key={label}><p>{label}</p><strong>{value}</strong></article>)}</section>
      <section className="panel"><div className="panel-title"><h2>Team distribution</h2><span>Filtered workload</span></div>{groups.map(g=><div className="bar-row" key={g.team}><span>{g.team}</span><div className="track" aria-hidden="true"><div style={{width:`${stats.total?g.total/stats.total*100:0}%`}}/></div><strong>{g.total}</strong></div>)}</section>
      <section className="panel"><div className="panel-title"><h2>Work items</h2><span>{items.length} matching records</span></div><div className="table-wrap"><table><thead><tr><th scope="col">ID</th><th scope="col">Work item</th><th scope="col">Team</th><th scope="col">Status</th><th scope="col">Hours</th></tr></thead><tbody>{items.map(i=><tr key={i.id}><td>{i.id}</td><td>{i.title}</td><td>{i.team}</td><td><span className={`status ${i.status}`}>{i.status}</span></td><td>{i.hours}</td></tr>)}</tbody></table>{!items.length&&<p className="empty">No records match these filters.</p>}</div></section>
      <section className="panel"><div className="panel-title"><h2>Effort analysis</h2><span>Based on current filters</span></div><div className="table-wrap"><table><thead><tr><th scope="col">Team</th><th scope="col">Records</th><th scope="col">Total hours</th><th scope="col">Average hours</th></tr></thead><tbody>{teamBreakdown(items).map(row => <tr key={row.team}><td>{row.team}</td><td>{row.count}</td><td>{row.hours}</td><td>{row.averageHours.toFixed(1)}</td></tr>)}</tbody></table></div></section>
      <section className="panel rationale"><h2>Engineering notes</h2><p>Pure TypeScript filtering and aggregation are isolated in a reusable core package. React renders derived data without duplicating state. The dashboard is intentionally independent of network services.</p><p>Source: <a href="https://github.com/kylevdnest-svg/GrimByte-Engineering-Showcase">public GitHub repository</a>. The dashboard and workflow simulator run locally in the browser; the API playground uses the optional local backend.</p></section>
      <WorkflowLab/>
      <ApiLab/>
      <DatabaseLab/>
      <IntelligenceLab/>
    </main></div>;
}
const root = document.getElementById('root');
if (!root) throw new Error('Application root missing');
createRoot(root).render(<StrictMode><App/></StrictMode>);
