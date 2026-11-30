import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { once } from 'node:events';
import { chromium } from 'playwright';
const prefix = '/GrimByte-Engineering-Showcase/';
const docs = new URL('../docs/', import.meta.url);
const assets = await readdir(new URL('assets/', docs));
const files = new Map([['', 'index.html'], ['index.html','index.html'], ...assets.map(a => ['assets/'+a,'assets/'+a])]);
const types = {html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css'};
const server = createServer(async (req,res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = pathname.startsWith(prefix) && files.get(pathname.slice(prefix.length));
  if (!file) { res.writeHead(404).end(); return; }
  try { const data = await readFile(new URL(file, docs)); res.writeHead(200, {'content-type':types[file.split('.').pop()] || 'application/octet-stream'}).end(data); }
  catch { res.writeHead(500).end(); }
});
let browser;
try {
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  const address = server.address(); assert(address && typeof address === 'object');
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({headless:true});
  const page = await browser.newPage();
  const faults = [], outbound = [];
  page.on('pageerror', e => faults.push(e.message));
  page.on('response', r => { if(r.status() >= 400 && r.url().startsWith(origin)) faults.push(`${r.status()} ${r.url()}`); });
  await page.route('**/*', route => { if (!route.request().url().startsWith(origin+prefix)) {outbound.push(route.request().url()); return route.abort();} return route.continue(); });
  await page.goto(origin+prefix);
  await page.getByRole('heading',{name:'Engineering dashboard'}).waitFor();
  await page.getByLabel('Team',{exact:true}).selectOption('Platform');
  assert(await page.getByRole('button',{name:'Reset filters'}).isEnabled());
  await page.getByRole('button',{name:'Reset filters'}).click();
  assert(await page.locator('#api').getByRole('button',{name:'Send request'}).isDisabled());
  assert(await page.locator('#database').getByRole('button',{name:'Load records'}).isDisabled());
  await page.locator('#intelligence').getByRole('button',{name:'Run advisory'}).click();
  await page.waitForFunction(() => document.querySelector('#intelligence pre')?.textContent?.includes('offline-fixture'));
  assert.deepEqual(faults,[]); assert.deepEqual(outbound,[]);
  console.log('PASS: project-subpath static assets, dashboard, disabled live controls, offline advisory and no external requests');
} finally { try { await browser?.close(); } finally { if(server.listening) await new Promise(resolve => server.close(resolve)); } }
