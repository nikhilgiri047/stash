import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPolicy, POLICY_NAMES } from './cache/policies.js';
import { simulate, generateTrace } from './cache/simulator.js';
import { buildMRC, recommendSize, stackDistances } from './cache/mrc.js';
import { recommend } from './cache/recommender.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STATIC = path.join(ROOT, 'static');

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req, limit = 10_000_000) {
  return new Promise((resolve, reject) => {
    let data = '';
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(new Error('too large')); req.destroy(); return; }
      data += c;
    });
    req.on('end', () => {
      if (!data) return resolve(null);
      try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.join(STATIC, urlPath.replace(/^\//, ''));
  if (!filePath.startsWith(STATIC)) { res.writeHead(403); res.end(); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    const ext = path.extname(filePath).toLowerCase();
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8', '.json': 'application/json',
      '.svg': 'image/svg+xml', '.png': 'image/png' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store' });
    res.end(data);
  });
}

const sseClients = new Set();
function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const r of sseClients) { try { r.write(msg); } catch {} }
}

export function createApp(opts = {}) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const pathname = url.pathname;
    // CSP headers
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff');

    try {
      if (pathname === '/health' || pathname === '/api/v1/health') {
        return json(res, 200, { status: 'ok', version: '1.0.0', policies: POLICY_NAMES.length });
      }
      if (pathname === '/api/v1/policies') {
        return json(res, 200, { policies: POLICY_NAMES.map(n => ({ name: n })) });
      }
      if (pathname === '/api/v1/sse') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' });
        sseClients.add(res);
        res.write('event: hello\ndata: {"ok":true}\n\n');
        req.on('close', () => sseClients.delete(res));
        return;
      }
      if (req.method === 'POST' && pathname === '/api/v1/simulate') {
        const body = await readBody(req);
        const trace = body.trace;
        const capacity = body.capacity || 10;
        const names = body.policies || null;
        if (!Array.isArray(trace) || trace.length === 0) return json(res, 400, { error: { code: 'bad_request', message: 'trace required' } });
        const results = simulate(trace, capacity, names);
        broadcast('simulate', { capacity, n: trace.length });
        return json(res, 200, { capacity, n: trace.length, results });
      }
      if (req.method === 'POST' && pathname === '/api/v1/mrc') {
        const body = await readBody(req);
        const trace = body.trace;
        const max = body.maxSize || Math.min(trace.length, 200);
        if (!Array.isArray(trace) || trace.length === 0) return json(res, 400, { error: { code: 'bad_request', message: 'trace required' } });
        const mrc = buildMRC(trace, max);
        const rec = recommendSize(mrc, body.target || 0.05);
        return json(res, 200, { sizes: mrc.sizes, missRates: mrc.missRates, recommended: rec });
      }
      if (req.method === 'POST' && pathname === '/api/v1/recommend') {
        const body = await readBody(req);
        const trace = body.trace;
        if (!Array.isArray(trace) || trace.length === 0) return json(res, 400, { error: { code: 'bad_request', message: 'trace required' } });
        const rec = recommend(trace, { maxSize: body.maxSize, target: body.target });
        return json(res, 200, rec);
      }
      if (req.method === 'POST' && pathname === '/api/v1/trace/generate') {
        const body = await readBody(req) || {};
        const trace = generateTrace(body.kind || 'zipf', body.n || 1000, body.opts || {});
        return json(res, 200, { trace, n: trace.length });
      }
      if (req.method === 'POST' && pathname === '/api/v1/stack-distances') {
        const body = await readBody(req);
        const trace = body.trace;
        const d = stackDistances(trace);
        return json(res, 200, { distances: d });
      }
      // static
      return serveStatic(req, res);
    } catch (e) {
      return json(res, 500, { error: { code: 'server_error', message: String(e && e.message || e) } });
    }
  });
  return server;
}
