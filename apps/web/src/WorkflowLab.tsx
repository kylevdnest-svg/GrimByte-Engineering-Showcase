import { useState } from 'react';
import { runWorkflow, sampleItems } from '@ges/core';

export function WorkflowLab() {
  const [itemId, setItemId] = useState('W-102');
  const [threshold, setThreshold] = useState('5');
  const item = sampleItems.find(record => record.id === itemId);
  const limit = Number(threshold);
  const valid = Number.isInteger(limit) && limit >= 1 && limit <= 100;
  const result = item && valid ? runWorkflow(item, limit) : undefined;
  return <section id="workflow" className="module-section" aria-labelledby="workflow-heading">
    <div className="intro"><p className="eyebrow">DEMONSTRATION 02</p><h2 id="workflow-heading">Workflow rule engine</h2><p>Change the input or escalation threshold to inspect a deterministic decision and its rule trace. No external systems are contacted.</p></div>
    <section className="panel workflow-controls"><label>Work item<select aria-label="Work item" value={itemId} onChange={e => setItemId(e.target.value)}>{sampleItems.map(record => <option key={record.id} value={record.id}>{record.id} | {record.title}</option>)}</select></label><label>Escalation threshold (hours)<input type="number" min="1" max="100" step="1" value={threshold} onChange={e => setThreshold(e.target.value)} aria-invalid={!valid} aria-describedby="threshold-help"/></label><p id="threshold-help">Enter a whole number from 1 to 100.</p></section>
    {item && <p className="input-summary">Input: {item.team} / {item.status} / {item.hours} estimated hours</p>}
    <div aria-live="polite">{result ? <>
      <section className="panel"><div className="panel-title"><h3>Decision</h3><span>First matching rule wins</span></div><div className="decision-grid"><div><small>Priority</small><strong>{result.decision.priority}</strong></div><div><small>Destination</small><strong>{result.decision.destination}</strong></div></div><p>{result.decision.reason}</p></section>
      <section className="panel"><h3>Execution trace</h3><ol className="trace-list">{result.trace.map(row => <li key={row.rule}><span>{row.rule}</span><strong className={row.selected ? 'chosen' : ''}>{row.selected ? 'Selected' : row.matched ? 'Matched / lower precedence' : 'Not matched'}</strong></li>)}</ol></section>
    </> : <p role="alert">Select an item and enter a valid threshold to evaluate the rules.</p>}</div>
  </section>;
}
