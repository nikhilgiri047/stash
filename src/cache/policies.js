// Stash — cache eviction policies.
// Common interface:
//   policy.access(key) -> { hit, evicted, reason }
//   policy.contains(key), policy.size(), policy.capacity
//   policy.snapshot() -> { keys: [...], meta: {...} }
//   policy.reset()

export class Policy {
  constructor(capacity, name) {
    this.capacity = Math.max(1, capacity | 0);
    this.name = name;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }
  access(_key) { throw new Error('not implemented'); }
  contains(_key) { throw new Error('not implemented'); }
  size() { throw new Error('not implemented'); }
  reset() {
    this.hits = 0; this.misses = 0; this.evictions = 0;
  }
  snapshot() { return { keys: [], meta: {} }; }
  stats() {
    const total = this.hits + this.misses;
    return { name: this.name, hits: this.hits, misses: this.misses,
      evictions: this.evictions, total, hitRate: total ? this.hits / total : 0 };
  }
}

// ---------- FIFO ----------
export class FIFO extends Policy {
  constructor(capacity) { super(capacity, 'FIFO'); this.q = []; this.set = new Set(); }
  access(key) {
    if (this.set.has(key)) { this.hits++; return { hit: true, evicted: null, reason: 'hit' }; }
    this.misses++;
    let evicted = null;
    if (this.q.length >= this.capacity) {
      evicted = this.q.shift();
      this.set.delete(evicted);
      this.evictions++;
    }
    this.q.push(key); this.set.add(key);
    return { hit: false, evicted, reason: evicted ? 'evict-oldest' : 'insert' };
  }
  contains(k) { return this.set.has(k); }
  size() { return this.q.length; }
  reset() { super.reset(); this.q = []; this.set.clear(); }
  snapshot() { return { keys: [...this.q], meta: {} }; }
}

// ---------- LRU ----------
export class LRU extends Policy {
  constructor(capacity) { super(capacity, 'LRU'); this.map = new Map(); } // Map preserves insertion order; move-to-end on access
  access(key) {
    if (this.map.has(key)) {
      this.hits++;
      // refresh recency: re-insert
      const v = this.map.get(key);
      this.map.delete(key);
      this.map.set(key, v);
      return { hit: true, evicted: null, reason: 'hit-refresh' };
    }
    this.misses++;
    let evicted = null;
    if (this.map.size >= this.capacity) {
      // evict LRU = first key
      const it = this.map.keys().next();
      evicted = it.value;
      this.map.delete(evicted);
      this.evictions++;
    }
    this.map.set(key, 1);
    return { hit: false, evicted, reason: evicted ? 'evict-lru' : 'insert' };
  }
  contains(k) { return this.map.has(k); }
  size() { return this.map.size; }
  reset() { super.reset(); this.map.clear(); }
  snapshot() { return { keys: [...this.map.keys()], meta: {} }; }
}

// ---------- LFU (least freq, tie-break oldest) ----------
export class LFU extends Policy {
  constructor(capacity) { super(capacity, 'LFU'); this.freq = new Map(); this.order = 0; this.items = new Map(); /* key -> {freq, seq} */ }
  access(key) {
    if (this.items.has(key)) {
      this.hits++;
      const it = this.items.get(key);
      it.freq += 1; it.seq = ++this.order;
      return { hit: true, evicted: null, reason: 'hit-incr' };
    }
    this.misses++;
    let evicted = null;
    if (this.items.size >= this.capacity) {
      // find victim: min freq, then min seq
      let victim = null;
      for (const [k, v] of this.items) {
        if (!victim || v.freq < victim.v.freq || (v.freq === victim.v.freq && v.seq < victim.v.seq)) {
          victim = { k, v };
        }
      }
      evicted = victim.k;
      this.items.delete(evicted);
      this.evictions++;
    }
    this.items.set(key, { freq: 1, seq: ++this.order });
    return { hit: false, evicted, reason: evicted ? 'evict-lfu' : 'insert' };
  }
  contains(k) { return this.items.has(k); }
  size() { return this.items.size; }
  reset() { super.reset(); this.items.clear(); this.order = 0; }
  snapshot() { return { keys: [...this.items.keys()], meta: {} }; }
}

// ---------- CLOCK (second chance) ----------
export class CLOCK extends Policy {
  constructor(capacity) { super(capacity, 'CLOCK'); this.ring = []; this.hand = 0; this.map = new Map(); /* key -> index */ }
  access(key) {
    if (this.map.has(key)) {
      this.hits++;
      const idx = this.map.get(key);
      this.ring[idx].ref = 1;
      return { hit: true, evicted: null, reason: 'hit-ref' };
    }
    this.misses++;
    let evicted = null;
    if (this.ring.length >= this.capacity) {
      // find victim
      while (true) {
        const slot = this.ring[this.hand];
        if (slot.ref === 1) { slot.ref = 0; this.hand = (this.hand + 1) % this.ring.length; }
        else {
          evicted = slot.key;
          this.map.delete(evicted);
          // replace in place
          this.ring[this.hand] = { key, ref: 0 };
          this.map.set(key, this.hand);
          this.hand = (this.hand + 1) % this.ring.length;
          this.evictions++;
          break;
        }
      }
    } else {
      const idx = this.ring.length;
      this.ring.push({ key, ref: 0 });
      this.map.set(key, idx);
    }
    return { hit: false, evicted, reason: evicted ? 'evict-clock' : 'insert' };
  }
  contains(k) { return this.map.has(k); }
  size() { return this.ring.length; }
  reset() { super.reset(); this.ring = []; this.hand = 0; this.map.clear(); }
  snapshot() { return { keys: this.ring.map(s => s.key), meta: {} }; }
}

// ---------- 2Q ----------
export class TwoQ extends Policy {
  constructor(capacity) {
    super(capacity, '2Q');
    const a1 = Math.max(1, Math.floor(capacity * 0.25));
    this.a1Cap = a1;          // probation FIFO
    this.am = new Map();      // protected LRU
    this.a1 = new Set();      // probation set (FIFO order via array)
    this.a1q = [];
    this.ghost = new Set();   // ghost of evicted from a1
  }
  access(key) {
    if (this.am.has(key)) {
      this.hits++;
      const v = this.am.get(key); this.am.delete(key); this.am.set(key, v);
      return { hit: true, evicted: null, reason: 'hit-am' };
    }
    if (this.a1q.includes(key)) {
      // promote to am
      this.hits++;
      this.a1.delete(key);
      const idx = this.a1q.indexOf(key); this.a1q.splice(idx, 1);
      if (this.am.size >= this.capacity - this.a1Cap) {
        // evict from am (LRU)
        const it = this.am.keys().next().value;
        this.am.delete(it);
      }
      this.am.set(key, 1);
      return { hit: true, evicted: null, reason: 'hit-promote' };
    }
    this.misses++;
    let evicted = null;
    // insert
    if (this.ghost.has(key)) {
      // directly to am
      if (this.am.size + this.a1q.length >= this.capacity) {
        // make room: evict from a1 or am
        if (this.a1q.length > 0) {
          const k = this.a1q.shift(); this.a1.delete(k); this.ghost.add(k);
          evicted = k; this.evictions++;
        } else {
          const it = this.am.keys().next().value; this.am.delete(it); evicted = it; this.evictions++;
        }
      }
      this.am.set(key, 1);
    } else {
      if (this.a1q.length >= this.a1Cap) {
        const k = this.a1q.shift(); this.a1.delete(k); this.ghost.add(k);
        // ghost bound
        if (this.ghost.size > this.capacity) { const g = this.ghost.values().next().value; this.ghost.delete(g); }
      }
      this.a1q.push(key); this.a1.add(key);
    }
    // enforce total capacity for a1+am
    while (this.a1q.length + this.am.size > this.capacity) {
      if (this.a1q.length > 0) { const k = this.a1q.shift(); this.a1.delete(k); this.ghost.add(k); evicted = k; this.evictions++; }
      else { const it = this.am.keys().next().value; this.am.delete(it); evicted = it; this.evictions++; }
    }
    return { hit: false, evicted, reason: evicted ? 'evict-2q' : 'insert' };
  }
  contains(k) { return this.am.has(k) || this.a1.has(k); }
  size() { return this.am.size + this.a1q.length; }
  reset() {
    super.reset(); this.am.clear(); this.a1.clear(); this.a1q = []; this.ghost.clear();
  }
  snapshot() { return { keys: [...this.a1q, ...this.am.keys()], meta: { a1: this.a1q.length, am: this.am.size } }; }
}

// ---------- ARC ----------
export class ARC extends Policy {
  constructor(capacity) {
    super(capacity, 'ARC');
    this.c = capacity;
    this.p = 0;
    this.T1 = new Map(); // recency (LRU order)
    this.T2 = new Map(); // frequency
    this.B1 = new Set(); // ghost of T1
    this.B2 = new Set(); // ghost of T2
  }
  _trim() {
    // ensure |T1|+|T2| <= c
    while (this.T1.size + this.T2.size > this.c) {
      if (this.T1.size > 0 && (this.T1.size > this.p || (this.B2.has && this.B2.size > 0 && this.T2.size === 0))) {
        // evict LRU from T1
        const k = this.T1.keys().next().value;
        this.T1.delete(k); this.B1.add(k);
        if (this.B1.size > this.c) { const g = this.B1.values().next().value; this.B1.delete(g); }
      } else {
        const k = this.T2.keys().next().value;
        this.T2.delete(k); this.B2.add(k);
        if (this.B2.size > this.c) { const g = this.B2.values().next().value; this.B2.delete(g); }
      }
    }
  }
  access(key) {
    if (this.T1.has(key) || this.T2.has(key)) {
      this.hits++;
      if (this.T1.has(key)) {
        // promote T1 -> T2
        this.T1.delete(key);
        this.T2.set(key, 1); // move to MRU of T2
        // re-insert to end
        const v = this.T2.get(key); this.T2.delete(key); this.T2.set(key, v);
      } else {
        const v = this.T2.get(key); this.T2.delete(key); this.T2.set(key, v);
      }
      return { hit: true, evicted: null, reason: 'hit' };
    }
    this.misses++;
    let evicted = null;
    // ghost hits adjust p
    if (this.B1.has(key)) {
      const delta = Math.max(1, this.B2.size / Math.max(1, this.B1.size));
      this.p = Math.min(this.c, this.p + delta);
    } else if (this.B2.has(key)) {
      const delta = Math.max(1, this.B1.size / Math.max(1, this.B2.size));
      this.p = Math.max(0, this.p - delta);
    }
    // remove from ghost
    this.B1.delete(key); this.B2.delete(key);
    // make room
    if (this.T1.size + this.T2.size >= this.c) {
      if (this.T1.size > 0 && (this.T1.size > this.p || (this.B2.has(key) === false && this.T2.size === 0))) {
        // Actually standard: if |T1| >= 1 and ((key in B2 and |T1|==p) ... ) simpler: evict from T1 if |T1|>p else T2
      }
    }
    // eviction decision
    if (this.T1.size + this.T2.size >= this.c) {
      let fromT1 = false;
      if (this.T1.size > 0 && (this.T1.size > this.p)) fromT1 = true;
      else if (this.T2.size === 0) fromT1 = true;
      if (fromT1) {
        const k = this.T1.keys().next().value;
        this.T1.delete(k); this.B1.add(k);
        if (this.B1.size > this.c) { const g = this.B1.values().next().value; this.B1.delete(g); }
        evicted = k; this.evictions++;
      } else {
        const k = this.T2.keys().next().value;
        this.T2.delete(k); this.B2.add(k);
        if (this.B2.size > this.c) { const g = this.B2.values().next().value; this.B2.delete(g); }
        evicted = k; this.evictions++;
      }
    }
    // insert into T1 (MRU)
    this.T1.set(key, 1);
    const v = this.T1.get(key); this.T1.delete(key); this.T1.set(key, v);
    this._trim();
    return { hit: false, evicted, reason: evicted ? 'evict-arc' : 'insert' };
  }
  contains(k) { return this.T1.has(k) || this.T2.has(k); }
  size() { return this.T1.size + this.T2.size; }
  reset() {
    super.reset(); this.p = 0; this.T1.clear(); this.T2.clear(); this.B1.clear(); this.B2.clear();
  }
  snapshot() { return { keys: [...this.T1.keys(), ...this.T2.keys()], meta: { p: this.p, t1: this.T1.size, t2: this.T2.size } }; }
}

// ---------- SIEVE ----------
export class SIEVE extends Policy {
  constructor(capacity) {
    super(capacity, 'SIEVE');
    this.q = [];            // array of {key, visited}, head=tail? we'll use: newest at index 0 (head), oldest at end (tail)
    this.map = new Map();    // key -> index in q
  }
  access(key) {
    if (this.map.has(key)) {
      this.hits++;
      const idx = this.map.get(key);
      this.q[idx].visited = true;
      return { hit: true, evicted: null, reason: 'hit-visit' };
    }
    this.misses++;
    let evicted = null;
    if (this.q.length >= this.capacity) {
      // hand starts at tail (last index) and moves toward head (index 0)
      let hand = this.q.length - 1;
      while (true) {
        if (this.q[hand].visited) {
          this.q[hand].visited = false;
          hand = hand - 1;
          if (hand < 0) hand = this.q.length - 1;
        } else {
          evicted = this.q[hand].key;
          // remove element at hand
          this.q.splice(hand, 1);
          this.map.delete(evicted);
          // rebuild map indices
          this.map.clear();
          this.q.forEach((s, i) => this.map.set(s.key, i));
          this.evictions++;
          break;
        }
      }
    }
    // insert new at head
    this.q.unshift({ key, visited: false });
    this.map.clear();
    this.q.forEach((s, i) => this.map.set(s.key, i));
    return { hit: false, evicted, reason: evicted ? 'evict-sieve' : 'insert' };
  }
  contains(k) { return this.map.has(k); }
  size() { return this.q.length; }
  reset() { super.reset(); this.q = []; this.map.clear(); }
  snapshot() { return { keys: this.q.map(s => s.key), meta: {} }; }
}

// ---------- S3-FIFO ----------
export class S3FIFO extends Policy {
  constructor(capacity) {
    super(capacity, 'S3-FIFO');
    this.sCap = Math.max(1, Math.floor(capacity * 0.1));
    this.mCap = capacity - this.sCap;
    this.S = []; // small fifo: {key, freq}
    this.M = []; // main fifo
    this.G = new Set(); // ghost (keys only)
    this.index = new Map(); // key -> 'S'|'M'
  }
  _find(arr, key) { return arr.findIndex(x => x.key === key); }
  access(key) {
    if (this.index.has(key)) {
      this.hits++;
      const loc = this.index.get(key);
      const arr = loc === 'S' ? this.S : this.M;
      const it = arr.find(x => x.key === key);
      if (it) it.freq = Math.min(3, it.freq + 1);
      return { hit: true, evicted: null, reason: 'hit' };
    }
    this.misses++;
    let evicted = null;
    // miss: insert
    if (this.G.has(key)) {
      // insert into M
      this._ensureRoom('M');
      // evict if needed
      evicted = this._evictOne();
      this.M.push({ key, freq: 0 });
      this.index.set(key, 'M');
    } else {
      // insert into S
      if (this.S.length + this.M.length >= this.capacity) {
        evicted = this._evictOne();
      }
      this.S.push({ key, freq: 0 });
      this.index.set(key, 'S');
    }
    // trim ghost
    while (this.G.size > this.capacity) {
      const g = this.G.values().next().value; this.G.delete(g);
    }
    return { hit: false, evicted, reason: evicted ? 'evict-s3' : 'insert' };
  }
  _evictOne() {
    // decide: evict from M if M oversized else from S
    let evicted = null;
    // loop until one eviction
    while (evicted === null) {
      if (this.M.length > this.mCap && this.M.length > 0) {
        // evict from M tail with reinsertion
        const it = this.M[0];
        if (it.freq > 0) {
          it.freq -= 1;
          this.M.shift();
          this.M.push(it); // reinsert at head? use push (tail->head approximated); keep simple: move to end
          // continue
        } else {
          const k = this.M.shift().key;
          this.index.delete(k);
          evicted = k; this.evictions++;
          this.G.add(k);
        }
      } else if (this.S.length > 0) {
        const it = this.S[0];
        // peek tail of S
        const tail = this.S[0];
        if (tail.freq > 1) {
          // promote to M
          this.S.shift();
          this.index.delete(tail.key);
          // make room in M
          if (this.M.length >= this.mCap) {
            // evict one from M first
            // recursive-ish: handle M
          }
          this.M.push({ key: tail.key, freq: Math.min(3, tail.freq - 1) }); //? 
          // simpler: push with freq 0? follow paper: clear bits
          this.M[this.M.length-1].freq = 0;
          this.index.set(tail.key, 'M');
        } else {
          const k = this.S.shift().key;
          this.index.delete(k);
          evicted = k; this.evictions++;
          this.G.add(k);
        }
      } else {
        // nothing to evict
        break;
      }
    }
    return evicted;
  }
  _ensureRoom(_loc) { /* handled in _evictOne */ }
  contains(k) { return this.index.has(k); }
  size() { return this.S.length + this.M.length; }
  reset() {
    super.reset(); this.S = []; this.M = []; this.G.clear(); this.index.clear();
  }
  snapshot() { return { keys: [...this.S.map(x=>x.key), ...this.M.map(x=>x.key)], meta: { s: this.S.length, m: this.M.length } }; }
}

// ---------- TinyLFU (admission via freq sketch + SLRU main) ----------
export class TinyLFU extends Policy {
  constructor(capacity) {
    super(capacity, 'TinyLFU');
    this.windowCap = Math.max(1, Math.floor(capacity * 0.05));
    this.probCap = Math.max(1, Math.floor((capacity - this.windowCap) * 0.2));
    this.protCap = Math.max(1, capacity - this.windowCap - this.probCap);
    this.window = []; // LRU (front=MRU)
    this.probation = []; // front=MRU
    this.protected = []; // front=MRU
    this.sketch = new Map();
    this.index = new Map(); // key -> segment
  }
  _inc(key) { this.sketch.set(key, (this.sketch.get(key) || 0) + 1); }
  _freq(key) { return this.sketch.get(key) || 0; }
  _removeSeg(key) {
    for (const seg of ['window','probation','protected']) {
      const arr = this[seg];
      const i = arr.indexOf(key);
      if (i >= 0) { arr.splice(i, 1); return seg; }
    }
    return null;
  }
  access(key) {
    if (this.index.has(key)) {
      this.hits++;
      this._inc(key);
      const seg = this.index.get(key);
      const arr = this[seg === 'W' ? 'window' : seg === 'P' ? 'probation' : 'protected'];
      const i = arr.indexOf(key);
      if (i >= 0) { arr.splice(i, 1); arr.unshift(key); }
      // probation -> protected promotion on hit
      if (seg === 'B' && this.protected.length < this.protCap) {
        const i2 = this.probation.indexOf(key);
        if (i2 >= 0) { this.probation.splice(i2, 1); this.protected.unshift(key); this.index.set(key, 'R'); }
      }
      return { hit: true, evicted: null, reason: 'hit' };
    }
    this.misses++;
    this._inc(key);
    let evicted = null;
    // insert into window
    this.window.unshift(key);
    this.index.set(key, 'W');
    // enforce window size: evict LRU (last) -> candidate for main admission
    while (this.window.length > this.windowCap) {
      const cand = this.window.pop();
      if (cand === key) continue;
      this.index.delete(cand);
      // try admit cand to probation
      let victim = null;
      if (this.probation.length >= this.probCap) victim = this.probation[this.probation.length - 1];
      if (victim === null || this._freq(cand) > this._freq(victim)) {
        if (victim !== null) {
          this.probation.splice(this.probation.indexOf(victim), 1);
          this.index.delete(victim);
          // victim evicted unless... evicted
          evicted = victim; this.evictions++;
        }
        this.probation.unshift(cand);
        this.index.set(cand, 'B');
      } else {
        // cand evicted
        evicted = cand; this.evictions++;
      }
    }
    // enforce probation+protected capacity
    while (this.probation.length + this.protected.length > this.probCap + this.protCap) {
      let v = null;
      if (this.probation.length > this.probCap) v = this.probation.pop();
      else v = this.protected.pop();
      if (v !== null) { this.index.delete(v); evicted = v; this.evictions++; }
      else break;
    }
    return { hit: false, evicted, reason: evicted ? 'evict-tinylfu' : 'insert' };
  }
  contains(k) { return this.index.has(k); }
  size() { return this.window.length + this.probation.length + this.protected.length; }
  reset() {
    super.reset(); this.window = []; this.probation = []; this.protected = []; this.sketch.clear(); this.index.clear();
  }
  snapshot() { return { keys: [...this.window, ...this.probation, ...this.protected], meta: { w: this.window.length, p: this.probation.length, r: this.protected.length } }; }
}

// ---------- Belady OPT (offline optimal) ----------
export class Belady extends Policy {
  constructor(capacity, trace) {
    super(capacity, 'Belady-OPT');
    this.trace = trace || [];
    this.i = 0;
  }
  // We implement as: on access, if miss and full, evict key whose next use is furthest (or never)
  access(key) {
    // lazy: ensure cache set
    if (!this.cache) this.cache = new Set();
    if (!this.pos) this.pos = 0;
    if (this.cache.has(key)) {
      this.hits++;
      return { hit: true, evicted: null, reason: 'hit' };
    }
    this.misses++;
    let evicted = null;
    if (this.cache.size >= this.capacity) {
      // choose victim
      let victim = null; let farthest = -1;
      for (const k of this.cache) {
        // find next occurrence index in trace after current pos
        let next = Infinity;
        for (let j = this.pos + 1; j < this.trace.length; j++) {
          if (this.trace[j] === k) { next = j; break; }
        }
        if (next > farthest) { farthest = next; victim = k; }
      }
      this.cache.delete(victim);
      evicted = victim; this.evictions++;
    }
    this.cache.add(key);
    this.pos++;
    return { hit: false, evicted, reason: evicted ? 'evict-belady' : 'insert' };
  }
  contains(k) { return this.cache ? this.cache.has(k) : false; }
  size() { return this.cache ? this.cache.size : 0; }
  reset() { super.reset(); this.cache = new Set(); this.pos = 0; }
  snapshot() { return { keys: this.cache ? [...this.cache] : [], meta: {} }; }
}

export const POLICY_NAMES = ['FIFO','LRU','LFU','CLOCK','2Q','ARC','SIEVE','S3-FIFO','TinyLFU','Belady-OPT'];

export function createPolicy(name, capacity, trace) {
  switch (name) {
    case 'FIFO': return new FIFO(capacity);
    case 'LRU': return new LRU(capacity);
    case 'LFU': return new LFU(capacity);
    case 'CLOCK': return new CLOCK(capacity);
    case '2Q': return new TwoQ(capacity);
    case 'ARC': return new ARC(capacity);
    case 'SIEVE': return new SIEVE(capacity);
    case 'S3-FIFO': return new S3FIFO(capacity);
    case 'TinyLFU': return new TinyLFU(capacity);
    case 'Belady-OPT': return new Belady(capacity, trace);
    default: throw new Error('unknown policy ' + name);
  }
}
