const $ = (id) => document.getElementById(id);
let trace = [];
let theme = localStorage.getItem('theme') || 'dark';
document.documentElement.dataset.theme = theme;

function setTheme(t) { theme = t; document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); }

// clock
function tick() { $('clock').textContent = new Date().toISOString().slice(11, 19) + ' UTC'; }
setInterval(tick, 1000); tick();

// policy list
const POLICIES = ['FIFO','LRU','LFU','CLOCK','2Q','ARC','SIEVE','S3-FIFO','TinyLFU','Belady-OPT'];
const selected = new Set(['LRU','LFU','SIEVE','S3-FIFO','Belady-OPT']);
function renderPolicyList() {
  const el = $('policyList');
  el.innerHTML = '';
  for (const p of POLICIES) {
    const row = document.createElement('label');
    row.className = 'policy-row';
    row.innerHTML = `<input type="checkbox" data-p="${p}" ${selected.has(p)?'checked':''}> ${p}`;
    row.querySelector('input').addEventListener('change', (e) => {
      if (e.target.checked) selected.add(p); else selected.delete(p);
    });
    el.appendChild(row);
  }
}
renderPolicyList();
$('selectAll').onclick = () => { POLICIES.forEach(p=>selected.add(p)); renderPolicyList(); };
$('selectNone').onclick = () => { selected.clear(); renderPolicyList(); };

// theme btn
$('themeBtn').onclick = () => setTheme(theme === 'dark' ? 'light' : 'dark');
$('helpBtn').onclick = () => $('helpModal').classList.remove('hidden');
$('closeHelp').onclick = () => $('helpModal').classList.add('hidden');

// canvas helpers
function setupCanvas(c) {
  const dpr = window.devicePixelRatio || 1;
  const rect = c.getBoundingClientRect();
  c.width = Math.floor(rect.width * dpr);
  c.height = Math.floor(rect.height * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, w: rect.width, h: rect.height };
}

function clear(ctx, w, h) { ctx.clearRect(0,0,w,h); ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); ctx.fillRect(0,0,w,h); }

// vault visualization: draw cache contents as blocks
function drawVault(results) {
  const c = $('vault');
  const { ctx, w, h } = setupCanvas(c);
  clear(ctx, w, h);
  const names = Object.keys(results);
  if (names.length === 0) { ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(); ctx.font='14px monospace'; ctx.fillText('Run a simulation to see the vault.', 20, h/2); return; }
  // pick first selected policy for vault display
  const name = names[0];
  const r = results[name];
  const keys = r.finalSnapshot.keys;
  const cap = parseInt($('capacity').value, 10);
  const cols = Math.min(keys.length, 40);
  const cellW = Math.max(8, (w - 40) / Math.max(1, Math.min(cap, 40)));
  const cellH = 22;
  const rows = Math.ceil(Math.min(cap, keys.length) / Math.floor((w-40)/cellW));
  let x = 20, y = 20;
  ctx.font = '10px monospace';
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const accent2 = getComputedStyle(document.documentElement).getPropertyValue('--accent2').trim();
  const border = getComputedStyle(document.documentElement).getPropertyValue('--border').trim();
  const text = getComputedStyle(document.documentElement).getPropertyValue('--text').trim();
  keys.slice(0, cap).forEach((k, i) => {
    const cx = 20 + (i % Math.floor((w-40)/cellW)) * cellW;
    const cy = 20 + Math.floor(i / Math.floor((w-40)/cellW)) * (cellH + 4);
    ctx.fillStyle = accent2;
    ctx.fillRect(cx, cy, cellW - 3, cellH);
    ctx.strokeStyle = border;
    ctx.strokeRect(cx, cy, cellW - 3, cellH);
    ctx.fillStyle = '#000';
    ctx.fillText(String(k).slice(0, Math.floor((cellW-3)/6)), cx + 2, cy + 14);
  });
  // stats
  ctx.fillStyle = text;
  ctx.font = '12px monospace';
  ctx.fillText(`${name}: ${keys.length}/${cap} cached · hit rate ${(r.hitRate*100).toFixed(1)}% · ${r.evictions} evictions`, 20, h - 10);
}

function drawMRC(mrc) {
  const c = $('mrcChart');
  const { ctx, w, h } = setupCanvas(c);
  clear(ctx, w, h);
  const pad = { l: 40, r: 10, t: 10, b: 30 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const sizes = mrc.sizes, mr = mrc.missRates;
  const maxS = sizes[sizes.length - 1];
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const accent2 = getComputedStyle(document.documentElement).getPropertyValue('--accent2').trim();
  const muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
  const border = getComputedStyle(document.documentElement).getPropertyValue('--border').trim();
  // axes
  ctx.strokeStyle = border; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, h - pad.b); ctx.lineTo(w - pad.r, h - pad.b); ctx.stroke();
  // y grid
  for (let i = 0; i <= 5; i++) {
    const y = pad.t + ph * (i / 5);
    ctx.strokeStyle = border; ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = muted; ctx.font = '9px monospace';
    ctx.fillText(((5 - i) / 5 * 100).toFixed(0) + '%', 2, y + 3);
  }
  // curve
  ctx.strokeStyle = accent; ctx.lineWidth = 2;
  ctx.beginPath();
  sizes.forEach((s, i) => {
    const x = pad.l + (s / maxS) * pw;
    const y = pad.t + mr[i] * ph;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  // recommended marker
  if (mrc.recommended) {
    const rs = mrc.recommended.size;
    const idx = sizes.indexOf(rs);
    if (idx >= 0) {
      const x = pad.l + (rs / maxS) * pw;
      const y = pad.t + mr[idx] * ph;
      ctx.fillStyle = accent2;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = text2Color();
      ctx.font = '10px monospace';
      ctx.fillText(`rec ${rs}`, x + 6, y - 6);
    }
  }
  ctx.fillStyle = muted; ctx.font = '10px monospace';
  ctx.fillText('cache size', w / 2 - 30, h - 8);
}

function text2Color() { return getComputedStyle(document.documentElement).getPropertyValue('--text').trim(); }

function drawTimeline(results) {
  const c = $('timelineChart');
  const { ctx, w, h } = setupCanvas(c);
  clear(ctx, w, h);
  const pad = { l: 40, r: 10, t: 10, b: 24 };
  const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
  const border = getComputedStyle(document.documentElement).getPropertyValue('--border').trim();
  const muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
  ctx.strokeStyle = border; ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, h - pad.b); ctx.lineTo(w - pad.r, h - pad.b); ctx.stroke();
  const colors = ['#f5a524','#3dd6a3','#ff5d6c','#7c9cff','#c792ea','#ffd166','#06d6a0','#ef476f','#118ab2','#073b4c'];
  let ci = 0;
  const names = Object.keys(results);
  for (const name of names) {
    const r = results[name];
    if (!r.timeline || r.timeline.length === 0) continue;
    const color = colors[ci % colors.length]; ci++;
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath();
    r.timeline.forEach((pt, i) => {
      const x = pad.l + (pt.i / (trace.length - 1 || 1)) * pw;
      const y = pad.t + (1 - pt.hitRate) * ph;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  // legend
  ctx.font = '9px monospace';
  let lx = pad.l;
  ci = 0;
  for (const name of names) {
    const color = colors[ci % colors.length]; ci++;
    ctx.fillStyle = color; ctx.fillRect(lx, 4, 8, 8);
    ctx.fillStyle = muted; ctx.fillText(name, lx + 10, 12);
    lx += 60;
  }
}

function renderLeaderboard(results) {
  const el = $('leaderboard');
  el.innerHTML = '';
  const rows = Object.entries(results).map(([name, r]) => ({ name, ...r })).sort((a,b) => b.hitRate - a.hitRate);
  rows.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'lb-row';
    row.innerHTML = `
      <span class="lb-rank">${i+1}</span>
      <span class="lb-name">${r.name}</span>
      <span class="lb-val">${(r.hitRate*100).toFixed(1)}%</span>
      <div class="lb-bar"><div class="lb-fill" style="width:${(r.hitRate*100).toFixed(1)}%"></div></div>
    `;
    el.appendChild(row);
  });
}

function renderRecommendation(rec) {
  const el = $('recommendation');
  if (!rec) { el.innerHTML = '<span class="muted">Run auto-recommend.</span>'; return; }
  el.innerHTML = `
    <div class="big">${rec.recommended.policy} @ ${rec.recommended.size}</div>
    <div>hit rate ${(rec.recommended.hitRate*100).toFixed(2)}% · ${rec.recommended.misses} misses · ${rec.recommended.evictions} evictions</div>
    <div class="just">${rec.justification}</div>
    <div class="just">Evaluated ${rec.evaluated} (policy,size) combos. Gap to Belady optimal: ${rec.gapToOptimal !== null ? (rec.gapToOptimal*100).toFixed(2)+'pp' : 'n/a'}.</div>
  `;
}

function renderDecisions(results) {
  const el = $('decisions');
  el.innerHTML = '';
  // show first policy's decisions
  const first = Object.keys(results)[0];
  if (!first) return;
  const decs = results[first].decisions || [];
  for (const d of decs.slice(0, 80)) {
    const row = document.createElement('div');
    row.className = 'dec-row';
    row.innerHTML = `<span>${d.i}</span><span>${String(d.key).slice(0,10)}</span><span class="${d.hit?'dec-hit':'dec-miss'}">${d.hit?'HIT':'MISS'}</span><span class="muted">${d.evicted ? 'evict '+d.evicted : d.reason}</span>`;
    el.appendChild(row);
  }
}

// actions
async function post(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json();
}

$('genTrace').onclick = async () => {
  const kind = $('traceKind').value;
  const n = parseInt($('traceN').value, 10);
  const keys = parseInt($('traceKeys').value, 10);
  const data = await post('/api/v1/trace/generate', { kind, n, opts: { keys } });
  trace = data.trace;
  $('vizStatus').textContent = `trace: ${trace.length} requests`;
};

$('runSim').onclick = async () => {
  if (trace.length === 0) await $('genTrace').onclick();
  const capacity = parseInt($('capacity').value, 10);
  const names = [...selected];
  const data = await post('/api/v1/simulate', { trace, capacity, policies: names });
  const results = data.results;
  drawVault(results);
  drawTimeline(results);
  renderLeaderboard(results);
  renderDecisions(results);
  $('vizStatus').textContent = `${trace.length} reqs · cap ${capacity} · ${names.length} policies`;
};

$('runMrc').onclick = async () => {
  if (trace.length === 0) await $('genTrace').onclick();
  const max = parseInt($('maxSize').value, 10);
  const target = parseFloat($('target').value);
  const data = await post('/api/v1/mrc', { trace, maxSize: max, target });
  drawMRC({ sizes: data.sizes, missRates: data.missRates, recommended: data.recommended });
  $('mrcStatus').textContent = `rec size ${data.recommended.size} · miss ${(data.recommended.missRate*100).toFixed(1)}%`;
};

$('runRec').onclick = async () => {
  if (trace.length === 0) await $('genTrace').onclick();
  const max = parseInt($('maxSize').value, 10);
  const target = parseFloat($('target').value);
  const data = await post('/api/v1/recommend', { trace, maxSize: max, target });
  renderRecommendation(data);
};

// SSE
const es = new EventSource('/api/v1/sse');
es.addEventListener('hello', () => {});

// keyboard
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  switch (e.key) {
    case 'g': $('genTrace').click(); break;
    case 'r': $('runSim').click(); break;
    case 'm': $('runMrc').click(); break;
    case 'a': $('runRec').click(); break;
    case 't': setTheme(theme === 'dark' ? 'light' : 'dark'); break;
    case '?': $('helpModal').classList.remove('hidden'); break;
    case 'Escape': $('helpModal').classList.add('hidden'); break;
  }
});

// resize redraw
window.addEventListener('resize', () => {});

// init
(async () => {
  await $('genTrace').onclick();
})();
