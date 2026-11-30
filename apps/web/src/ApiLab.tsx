/// <reference types="vite/client" />
import { useState } from 'react';

type Identity = 'none' | 'reader' | 'operator';
type Endpoint = 'health' | 'items' | 'workflow';
const endpoints = {
  health: { method: 'GET', path: '/api/health' },
  items: { method: 'GET', path: '/api/items?team=Platform' },
  workflow: { method: 'POST', path: '/api/workflow/evaluate' },
} as const;

export function ApiLab() {
  const [identity, setIdentity] = useState<Identity>('reader');
  const [endpoint, setEndpoint] = useState<Endpoint>('items');
  const [threshold, setThreshold] = useState('5');
  const [response, setResponse] = useState('No request sent.');
  const [busy, setBusy] = useState(false);
  const local = import.meta.env.DEV;
  const target = endpoints[endpoint];
  async function send() {
    if (!local || busy) return;
    setBusy(true);
    setResponse('Sending request…');
    try {
      const headers: Record<string, string> = {};
      if (identity !== 'none') headers.authorization = `Bearer demo-${identity}`;
      if (target.method === 'POST') headers['content-type'] = 'application/json';
      const result = await fetch(target.path, {
        method: target.method, headers,
        body: target.method === 'POST' ? JSON.stringify({ itemId: 'W-102', threshold: Number(threshold) }) : undefined,
        signal: AbortSignal.timeout(5000),
      });
      if (!result.headers.get('content-type')?.includes('application/json')) {
        setResponse(`HTTP ${result.status} — API unavailable or non-JSON response. Start pnpm api in a separate terminal.`);
        return;
      }
      const data: unknown = await result.json();
      setResponse(`HTTP ${result.status}\nRequest ID: ${result.headers.get('x-request-id') ?? 'unavailable'}\n\n${JSON.stringify(data, null, 2)}`);
    } catch {
      setResponse('Request failed or timed out. Check that the local API is running on port 4181.');
    } finally { setBusy(false); }
  }
  return <section id="api" className="module-section" aria-labelledby="api-heading">
    <div className="intro"><p className="eyebrow">DEMONSTRATION 03</p><h2 id="api-heading">API &amp; access control</h2><p>Inspect real HTTP responses, input validation, role checks and correlation IDs. The demonstration identities are public fixtures, not production authentication.</p></div>
    <section className="panel"><div className="panel-title"><h3>Request playground</h3><span>{local ? 'Local API mode' : 'Static contract preview'}</span></div>
      {!local && <p>Live requests are disabled in the static build. Clone the repository and run the local API and development server to try them.</p>}
      <div className="workflow-controls"><label>Endpoint<select aria-label="Endpoint" disabled={busy} value={endpoint} onChange={e => setEndpoint(e.target.value as Endpoint)}><option value="health">Health (public)</option><option value="items">Read work items</option><option value="workflow">Evaluate workflow</option></select></label><label>Demo identity<select aria-label="Demo identity" disabled={busy} value={identity} onChange={e => setIdentity(e.target.value as Identity)}><option value="none">Anonymous</option><option value="reader">Reader</option><option value="operator">Operator</option></select></label>{endpoint === 'workflow' && <label>Threshold<input disabled={busy} type="number" value={threshold} onChange={e => setThreshold(e.target.value)}/></label>}</div>
      <p><code>{target.method} {target.path}</code></p>
      {endpoint === 'workflow' && <pre className="api-output">{JSON.stringify({ itemId: 'W-102', threshold: Number(threshold) }, null, 2)}</pre>}
      <button disabled={!local || busy} onClick={() => void send()}>{busy ? 'Sending…' : 'Send request'}</button>
      <p>Try a reader on the operator endpoint for a 403, or an operator with a threshold of 0 for a 400. Health needs no identity.</p>
    </section><section className="panel"><h3>Response</h3><pre className="api-output" aria-live="polite">{response}</pre></section>
  </section>;
}
