import { useState } from 'react';
import { requestAdvice, sampleItems } from '@ges/core';
export function IntelligenceLab() {
  const [id,setId] = useState('W-102');
  const [threshold,setThreshold] = useState('5');
  const [output,setOutput] = useState('No advisory run yet.');
  const [busy,setBusy] = useState(false);
  const [transport,setTransport] = useState<'browser'|'http'>('browser');
  const valid = Number.isInteger(Number(threshold)) && Number(threshold)>=1 && Number(threshold)<=100;
  async function run() {
    const item = sampleItems.find(row=>row.id===id);
    if (!item || !valid || busy) return;
    setBusy(true);
    try {
      if (transport==='browser') setOutput(JSON.stringify(await requestAdvice({item,threshold:Number(threshold)}),null,2));
      else {
        const response = await fetch('/api/intelligence/suggest',{method:'POST',headers:{authorization:'Bearer demo-operator','content-type':'application/json'},body:JSON.stringify({itemId:id,threshold:Number(threshold)}),signal:AbortSignal.timeout(5000)});
        if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Non-JSON response');
        setOutput(`HTTP ${response.status}\n${JSON.stringify(await response.json(),null,2)}`);
      }
    } catch { setOutput('Advisory run failed. For HTTP mode, check the local API.'); }
    finally { setBusy(false); }
  }
  return <section id="intelligence" className="module-section" aria-labelledby="intelligence-heading">
    <div className="intro"><p className="eyebrow">DEMONSTRATION 05</p><h2 id="intelligence-heading">AI integration architecture</h2><p>Explore a provider boundary, structured output validation and evidence references. This deterministic offline fixture is not a language model and makes no external AI calls.</p></div>
    <section className="panel"><div className="panel-title"><h3>Advisory playground</h3><span>Offline fixture / advisory only</span></div>
      <div className="workflow-controls"><label>Work item<select aria-label="Work item" value={id} disabled={busy} onChange={e=>{setId(e.target.value);setOutput('Inputs changed. Run again.');}}>{sampleItems.map(item=><option key={item.id} value={item.id}>{item.id} — {item.title}</option>)}</select></label><label>Review threshold<input type="number" min="1" max="100" step="1" value={threshold} disabled={busy} onChange={e=>{setThreshold(e.target.value);setOutput('Inputs changed. Run again.');}}/></label><label>Execution path<select aria-label="Execution path" value={transport} disabled={busy} onChange={e=>{setTransport(e.target.value as 'browser'|'http');setOutput('Execution path changed. Run again.');}}><option value="browser">Browser fixture</option>{import.meta.env.DEV&&<option value="http">Local HTTP fixture</option>}</select></label></div>
      {!valid&&<p role="alert">Enter a whole number from 1 to 100.</p>}<p>Suggestions never modify records. A human must review any action.</p><button disabled={!valid||busy} onClick={()=>void run()}>{busy?'Running…':'Run advisory'}</button><pre className="api-output" aria-live="polite">{output}</pre></section>
  </section>;
}
