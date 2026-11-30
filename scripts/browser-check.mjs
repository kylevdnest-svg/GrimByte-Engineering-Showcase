import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import axe from 'axe-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const evidence = process.env.GES_BROWSER_EVIDENCE;
if (!evidence || !path.isAbsolute(evidence) || path.relative(root, evidence).split(path.sep)[0] !== '..') {
  throw new Error('GES_BROWSER_EVIDENCE must be an absolute directory outside the repository.');
}
await mkdir(evidence, { recursive: true });
const children = [];
let browser;
let passed = 0;
const faults = [];
const web = path.join(root, 'apps/web');
const api = path.join(root, 'apps/api');
const vite = path.join(web, 'node_modules/vite/bin/vite.js');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function free(port) {
  const server = net.createServer();
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
function start(name, cwd, args, extra = {}) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...extra }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const entry = { name, child, output: '', error: null };
  children.push(entry);
  child.on('error', error => { entry.error = error; });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { entry.output = (entry.output + chunk.toString()).slice(-30000); });
  return entry;
}
async function ready(entry, url) {
  for (let i = 0; i < 120; i++) {
    if (entry.error || entry.child.exitCode !== null || entry.child.signalCode !== null) throw new Error(`${entry.name} exited: ${entry.error ?? entry.child.exitCode}\n${entry.output}`);
    try { if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return; } catch {}
    await delay(500);
  }
  throw new Error(`${entry.name} readiness timed out\n${entry.output}`);
}
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`PASS browser ${passed}: ${name}`);
}
async function textIncludes(locator, expected) {
  for (let i = 0; i < 100; i++) {
    if ((await locator.textContent())?.includes(expected)) return;
    await delay(100);
  }
  assert.fail(`Expected ${JSON.stringify(expected)}, got ${await locator.textContent()}`);
}
async function noOverflow(page) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Page has horizontal overflow');
}
function monitor(page) { page.on('pageerror', error => faults.push(error.message)); }
try {
  for (const port of [4180, 4181, 4182]) await free(port);
  const backend = start('api', api, ['--import', 'tsx', 'src/server.ts'], { GES_DATABASE: '1' });
  await ready(backend, 'http://127.0.0.1:4181/api/health');
  const dev = start('web-dev', web, [vite, '--host', '127.0.0.1', '--port', '4180', '--strictPort']);
  await ready(dev, 'http://127.0.0.1:4180/');
  const preview = start('web-preview', web, [vite, 'preview', '--host', '127.0.0.1', '--port', '4182', '--strictPort']);
  await ready(preview, 'http://127.0.0.1:4182/');
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  monitor(page);
  const apiCalls = [];
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) apiCalls.push(request.url()); });
  await page.goto('http://127.0.0.1:4182/');
  await page.getByRole('heading', { name: 'Engineering dashboard' }).waitFor();
  await check('static desktop dashboard, keyboard skip link and navigation', async () => {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Skip to content');
    await page.keyboard.press('Enter');
    await page.getByRole('navigation', { name: 'Demonstrations' }).getByRole('link').nth(1).click();
    assert.equal(new URL(page.url()).hash, '#workflow');
    await page.getByRole('navigation', { name: 'Demonstrations' }).getByRole('link').first().click();
    await noOverflow(page);
    await page.screenshot({ path: path.join(evidence, 'desktop-dashboard.png'), animations: 'disabled' });
  });
  await check('dashboard filters, empty state and reset', async () => {
    const records = page.getByRole('table').first().locator('tbody tr');
    assert.equal(await records.count(), 8);
    await page.getByLabel('Team', { exact: true }).selectOption('Platform');
    assert.equal(await records.count(), 3);
    await page.getByLabel('Status', { exact: true }).selectOption('resolved');
    assert.equal(await records.count(), 2);
    await page.getByLabel('Search', { exact: true }).fill('does-not-exist');
    assert.equal(await records.count(), 0);
    await page.getByText('No records match these filters.').waitFor();
    await page.getByRole('button', { name: 'Reset filters' }).click();
    assert.equal(await records.count(), 8);
  });
  await check('workflow precedence and invalid input recovery', async () => {
    const section = page.locator('#workflow');
    await section.getByLabel('Work item').selectOption('W-102');
    await section.getByLabel('Escalation threshold (hours)').fill('5');
    await textIncludes(section.locator('.decision-grid'), 'high');
    await section.getByLabel('Escalation threshold (hours)').fill('0');
    await section.getByRole('alert').waitFor();
    await section.getByLabel('Escalation threshold (hours)').fill('5');
    await section.getByLabel('Work item').selectOption('W-101');
    await textIncludes(section.locator('.decision-grid'), 'closed');
    await section.getByLabel('Work item').selectOption('W-102');
    await section.screenshot({ path: path.join(evidence, 'workflow.png'), animations: 'disabled' });
  });
  await check('static API/database controls disabled and no network requests', async () => {
    assert(await page.locator('#api').getByRole('button', { name: 'Send request' }).isDisabled());
    assert(await page.locator('#database').getByRole('button', { name: 'Load records' }).isDisabled());
    assert.equal(await page.locator('#intelligence').getByLabel('Execution path').locator('option').count(), 1);
    assert.equal(apiCalls.length, 0);
  });
  await check('offline advisory output and validation', async () => {
    const section = page.locator('#intelligence');
    await section.getByLabel('Review threshold').fill('0');
    assert(await section.getByRole('button', { name: 'Run advisory' }).isDisabled());
    await section.getByLabel('Review threshold').fill('5');
    await section.getByRole('button', { name: 'Run advisory' }).click();
    await textIncludes(section.locator('pre'), '"mode": "offline-fixture"');
    await textIncludes(section.locator('pre'), '"action": "escalate"');
    assert.equal(apiCalls.length, 0);
    await section.screenshot({ path: path.join(evidence, 'intelligence.png'), animations: 'disabled' });
  });
  await check('automated accessibility audit (static desktop)', async () => {
    await page.evaluate(axe.source);
    const result = await page.evaluate(() => window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
    const violations = result.violations.map(({ id, impact, description, nodes }) => ({ id, impact, description, targets: nodes.map(n => n.target) }));
    await writeFile(path.join(evidence, 'accessibility.json'), JSON.stringify({ violations, passedRules: result.passes.length }, null, 2));
    console.log('Accessibility violations:', JSON.stringify(violations));
    assert.equal(violations.length, 0, 'WCAG-tagged axe rules reported violations');
  });
  await check('mobile layout and usable controls', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:4182/');
    await page.getByRole('heading', { name: 'Engineering dashboard' }).waitFor();
    await noOverflow(page);
    await page.getByLabel('Search', { exact: true }).fill('API response');
    assert.equal(await page.getByRole('table').first().locator('tbody tr').count(), 1);
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(evidence, 'mobile-dashboard.png'), animations: 'disabled' });
  });
  await page.close();
  const live = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  monitor(live);
  await live.goto('http://127.0.0.1:4180/');
  await live.getByRole('heading', { name: 'Engineering dashboard' }).waitFor();
  await check('real HTTP authorization, validation and correlation ID', async () => {
    const section = live.locator('#api');
    const output = section.locator('pre[aria-live]');
    const send = section.getByRole('button', { name: 'Send request' });
    await section.getByLabel('Demo identity').selectOption('none');
    await send.click(); await textIncludes(output, 'HTTP 401');
    await section.getByLabel('Demo identity').selectOption('reader');
    await send.click(); await textIncludes(output, 'HTTP 200');
    await textIncludes(output, 'Request ID:');
    await section.getByLabel('Endpoint').selectOption('workflow');
    await send.click(); await textIncludes(output, 'HTTP 403');
    await section.getByLabel('Demo identity').selectOption('operator');
    await section.getByLabel('Threshold', { exact: true }).fill('0');
    await send.click(); await textIncludes(output, 'HTTP 400');
    await section.getByLabel('Threshold', { exact: true }).fill('5');
    await send.click(); await textIncludes(output, 'HTTP 200');
    await section.screenshot({ path: path.join(evidence, 'api.png'), animations: 'disabled' });
  });
  await check('real database reads and audit history (no browser writes)', async () => {
    const section = live.locator('#database');
    await section.getByRole('button', { name: 'Load records' }).click();
    await textIncludes(section.locator('pre'), 'HTTP 200');
    await textIncludes(section.locator('pre'), 'W-101');
    assert(await section.getByRole('button', { name: 'Save status' }).isEnabled());
    await section.getByRole('button', { name: 'Read audit history' }).click();
    await textIncludes(section.locator('pre'), '"events"');
    await textIncludes(section.locator('pre'), 'HTTP 200');
    await section.screenshot({ path: path.join(evidence, 'database.png'), animations: 'disabled' });
  });
  await check('real HTTP offline advisory contract', async () => {
    const section = live.locator('#intelligence');
    await section.getByLabel('Execution path').selectOption('http');
    await section.getByRole('button', { name: 'Run advisory' }).click();
    await textIncludes(section.locator('pre'), 'HTTP 200');
    await textIncludes(section.locator('pre'), '"mode": "offline-fixture"');
  });
  await check('no uncaught page errors', async () => assert.deepEqual(faults, []));
  console.log(`PASS: ${passed} browser checks. Evidence: ${evidence}`);
} finally {
  try { await browser?.close(); } finally {
    for (const entry of children.reverse()) {
      if (entry.child.exitCode === null && entry.child.signalCode === null && !entry.error) {
        entry.child.kill();
        await Promise.race([once(entry.child, 'exit').catch(() => {}), delay(3000)]);
      }
      await writeFile(path.join(evidence, `${entry.name}.log`), entry.output);
    }
  }
}
