/* AFTERHOURS minigame adapter + three ORIGINAL pure-logic minigames (no third-party code).
 * Contract (WP05): init, start, input(submit), step/tick(timeout), snapshot, cancel, dispose, typed result {matchId, game, ranking}.
 * The adapter applies a reward exactly once per matchId (replay protection). Results are client-side here (local lab):
 * a real server must re-derive/validate them (see docs). UMD: usable in Node tests and in the browser (AH3D.Minigames). */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else { root.AH3D = root.AH3D || {}; root.AH3D.Minigames = factory(); } })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const rankBy = (ids, scoreOf, tie) => { // dense competition ranking, deterministic: equal scores share the rank
    const arr = ids.map((id, i) => ({ id, score: scoreOf(id), i })).sort((a, b) => b.score - a.score || (tie ? tie(a.id) - tie(b.id) : a.i - b.i));
    let rank = 0, prev = null; return arr.map((e, k) => { if (prev === null || e.score !== prev) { rank = k + 1; prev = e.score; } return { id: e.id, rank, score: e.score }; });
  };

  // ------------------------------------------------------------------ TAP RACE: most valid taps in the time window
  const TapRace = {
    id: 'tap-race', title: 'Tap Race', minPlayers: 1, maxPlayers: 8, duration: 8, maxTapsPerSec: 12,
    init(p, seed) { const r = rng(seed); this.ids = p.slice(); this.t = 0; this.taps = {}; this.last = {}; this.bots = {}; this.ids.forEach(id => { this.taps[id] = 0; this.last[id] = -1; }); return this; },
    setBots(ids, seed) { const r = rng(seed ^ 0x9e3779b9); ids.forEach(id => { this.bots[id] = { rate: 4.2 + r() * 3.4, acc: r() }; }); return this; },
    input(id, a) { if (!(id in this.taps) || a !== 'tap' || this.over()) return false; if (this.last[id] >= 0 && this.t - this.last[id] < 1 / this.maxTapsPerSec) return false; this.last[id] = this.t; this.taps[id]++; return true; },
    step(dt) { if (this.over()) return; const n = Math.min(dt, this.duration - this.t); this.t += n; for (const id in this.bots) { const b = this.bots[id]; b.acc += b.rate * n; while (b.acc >= 1) { b.acc -= 1; this.taps[id]++; } } },
    over() { return this.t >= this.duration - 1e-9; }, snapshot() { return { t: +this.t.toFixed(3), taps: Object.assign({}, this.taps) }; },
    scores() { return rankBy(this.ids, id => this.taps[id]); }
  };

  // ------------------------------------------------------------------ AIR HOCKEY: 1v1, first to 3 or highest at time limit, then 10 s sudden death
  const AirHockey = {
    id: 'air-hockey', title: 'Air Hockey', minPlayers: 2, maxPlayers: 2, duration: 40, goalsToWin: 3, W: 100, H: 60, GOAL: 22, R: 3, PR: 5, DRAG: 0.28, RESTITUTION: 0.92, SUDDEN: 10,
    init(p, seed) { this.ids = p.slice(0, 2); this.r = rng(seed); this.t = 0; this.score = { [this.ids[0]]: 0, [this.ids[1]]: 0 }; this.ai = {}; this.overFlag = false; this.sudden = false; this.reset(this.ids[0]); return this; },
    setBots(ids) { ids.forEach(id => { this.ai[id] = true; }); return this; },
    reset(server) { const s = server === this.ids[0] ? -1 : 1; this.puck = { x: this.W / 2 + s * 12, y: this.H / 2, vx: 0, vy: 0 }; this.pad = { [this.ids[0]]: { x: 12, y: this.H / 2, vx: 0, vy: 0, tx: 12, ty: this.H / 2 }, [this.ids[1]]: { x: this.W - 12, y: this.H / 2, vx: 0, vy: 0, tx: this.W - 12, ty: this.H / 2 } }; this.serve = 0.6; },
    input(id, a) { const p = this.pad[id]; if (!p || this.over() || this.ai[id] || !a || typeof a.x !== 'number' || typeof a.y !== 'number' || !isFinite(a.x + a.y)) return false; const side = id === this.ids[0] ? 0 : 1; const lo = side ? this.W / 2 + this.PR * 0.2 : this.R; const hi = side ? this.W - this.R : this.W / 2 - this.PR * 0.2; p.tx = Math.max(lo, Math.min(hi, a.x)); p.ty = Math.max(this.R, Math.min(this.H - this.R, a.y)); return true; },
    step(dt) {
      if (this.over()) return; const h = 1 / 120; let left = Math.min(dt, 0.1);
      while (left > 1e-9) { const d = Math.min(h, left); left -= d; this.sub(d); if (this.over()) break; }
    },
    sub(dt) {
      this.t += dt; if (this.serve > 0) { this.serve -= dt; }
      for (const id of this.ids) { const p = this.pad[id], side = id === this.ids[0] ? 0 : 1;
        if (this.ai[id]) { // attack when the puck is on our half (strike through puck toward the opponent goal), otherwise defend the goal mouth
          const k = this.puck, own = side ? k.x > this.W / 2 : k.x < this.W / 2, gx = side ? 0 : this.W, gy = this.H / 2, home = side ? this.W - 12 : 12;
          if (own && Math.hypot(k.vx, k.vy) < 90) { const ax = gx - k.x, ay = gy - k.y + (this.r() - 0.5) * 18, al = Math.hypot(ax, ay) || 1, off = this.R + this.PR - 1; p.tx = k.x - ax / al * off; p.ty = k.y - ay / al * off; }
          else { p.tx = home; p.ty = this.H / 2 + (k.y - this.H / 2) * 0.55 + (this.r() - 0.5) * 2; }
          const lo = side ? this.W / 2 + 2 : this.R, hi = side ? this.W - this.R : this.W / 2 - 2; p.tx = Math.max(lo, Math.min(hi, p.tx)); p.ty = Math.max(this.R, Math.min(this.H - this.R, p.ty)); }
        const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy), vmax = this.ai[id] ? 80 : 110, sp = Math.min(vmax, dist / dt); const ox = p.x, oy = p.y;
        if (dist > 1e-6) { p.x += dx / dist * sp * dt; p.y += dy / dist * sp * dt; } p.vx = (p.x - ox) / dt; p.vy = (p.y - oy) / dt;
        // paddle–puck collision with impact transfer
        const k = this.puck, ex = k.x - p.x, ey = k.y - p.y, d = Math.hypot(ex, ey), min = this.R + this.PR;
        if (d < min && d > 1e-9) { const nx = ex / d, ny = ey / d; k.x = p.x + nx * min; k.y = p.y + ny * min; const rv = (k.vx - p.vx) * nx + (k.vy - p.vy) * ny; if (rv < 0) { k.vx -= (1 + this.RESTITUTION) * rv * nx; k.vy -= (1 + this.RESTITUTION) * rv * ny; } const v = Math.hypot(k.vx, k.vy); if (v > 140) { k.vx *= 140 / v; k.vy *= 140 / v; } }
      }
      const k = this.puck; if (this.serve > 0) return; k.x += k.vx * dt; k.y += k.vy * dt; const f = Math.exp(-this.DRAG * dt); k.vx *= f; k.vy *= f;
      const gy0 = (this.H - this.GOAL) / 2, gy1 = gy0 + this.GOAL;
      if (k.y < this.PR) { k.y = this.PR; k.vy = Math.abs(k.vy) * this.RESTITUTION; } if (k.y > this.H - this.PR) { k.y = this.H - this.PR; k.vy = -Math.abs(k.vy) * this.RESTITUTION; }
      if (k.x < this.PR) { if (k.y > gy0 && k.y < gy1) { if (k.x < -this.PR) this.goal(1); } else { k.x = this.PR; k.vx = Math.abs(k.vx) * this.RESTITUTION; } }
      if (k.x > this.W - this.PR) { if (k.y > gy0 && k.y < gy1) { if (k.x > this.W + this.PR) this.goal(0); } else { k.x = this.W - this.PR; k.vx = -Math.abs(k.vx) * this.RESTITUTION; } }
      if (this.t >= this.duration && !this.sudden) { if (this.score[this.ids[0]] === this.score[this.ids[1]]) this.sudden = true; else this.overFlag = true; }
      if (this.sudden && this.t >= this.duration + this.SUDDEN) this.overFlag = true;
    },
    goal(scorerIdx) { const id = this.ids[scorerIdx]; this.score[id]++; if (this.score[id] >= this.goalsToWin || this.sudden) { this.overFlag = true; return; } this.reset(this.ids[1 - scorerIdx]); },
    over() { return this.overFlag; }, snapshot() { return { t: +this.t.toFixed(3), puck: { x: +this.puck.x.toFixed(2), y: +this.puck.y.toFixed(2) }, score: Object.assign({}, this.score), sudden: this.sudden }; },
    scores() { return rankBy(this.ids, id => this.score[id]); }
  };

  // ------------------------------------------------------------------ LIGHT TRAILS: grid survival, last rider alive wins (rank by crash order)
  const LightTrails = {
    id: 'light-trails', title: 'Light Trails', minPlayers: 1, maxPlayers: 8, duration: 45, cols: 44, rows: 26, stepTime: 0.11,
    init(p, seed) { this.ids = p.slice(); this.r = rng(seed); this.t = 0; this.acc = 0; this.grid = new Int8Array(this.cols * this.rows).fill(-1); this.riders = {}; this.order = []; this.ai = {}; this.tick = 0;
      const n = this.ids.length; this.ids.forEach((id, i) => { const a = (i / n) * Math.PI * 2, x = Math.round(this.cols / 2 + Math.cos(a) * (this.cols / 2 - 5)), y = Math.round(this.rows / 2 + Math.sin(a) * (this.rows / 2 - 4)); const dir = ((Math.round((a + Math.PI) / (Math.PI / 2)) % 4) + 4) % 4; this.riders[id] = { x, y, dir, alive: true, turn: 0, diedAt: -1 }; this.grid[y * this.cols + x] = i; }); return this; },
    setBots(ids) { ids.forEach(id => { this.ai[id] = true; }); return this; },
    DX: [1, 0, -1, 0], DY: [0, 1, 0, -1],
    input(id, a) { const r = this.riders[id]; if (!r || !r.alive || this.over() || this.ai[id] || (a !== 'left' && a !== 'right')) return false; r.turn = a === 'left' ? -1 : 1; return true; },
    free(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows && this.grid[y * this.cols + x] < 0; },
    step(dt) { if (this.over()) return; this.acc += dt; while (this.acc >= this.stepTime && !this.over()) { this.acc -= this.stepTime; this.advance(); } this.t = Math.min(this.duration, this.t + dt); },
    advance() {
      this.tick++; const alive = this.ids.filter(i => this.riders[i].alive);
      for (const id of alive) { const r = this.riders[id]; if (this.ai[id]) { const tryDir = d => this.free(r.x + this.DX[d], r.y + this.DY[d]); const f = r.dir, l = (r.dir + 3) % 4, rt = (r.dir + 1) % 4; const ahead2 = this.free(r.x + this.DX[f] * 2, r.y + this.DY[f] * 2); if (!tryDir(f) || (!ahead2 && this.r() < 0.7) || this.r() < 0.04) { const opts = [l, rt].filter(tryDir); if (opts.length) r.dir = opts[Math.floor(this.r() * opts.length)]; } } else if (r.turn) { r.dir = (r.dir + (r.turn < 0 ? 3 : 1)) % 4; r.turn = 0; } }
      const target = {}; for (const id of alive) { const r = this.riders[id]; target[id] = [r.x + this.DX[r.dir], r.y + this.DY[r.dir]]; }
      const crashed = new Set();
      for (const id of alive) { const [x, y] = target[id]; if (!this.free(x, y)) crashed.add(id); }
      for (const a of alive) for (const b of alive) if (a < b && target[a][0] === target[b][0] && target[a][1] === target[b][1]) { crashed.add(a); crashed.add(b); }
      for (const id of alive) { const r = this.riders[id]; if (crashed.has(id)) { r.alive = false; r.diedAt = this.tick; } else { r.x = target[id][0]; r.y = target[id][1]; this.grid[r.y * this.cols + r.x] = this.ids.indexOf(id); } }
    },
    over() { const alive = this.ids.filter(i => this.riders[i].alive).length; return this.t >= this.duration - 1e-9 || alive === 0 || (this.ids.length > 1 && alive <= 1); },
    snapshot() { const o = {}; for (const id of this.ids) { const r = this.riders[id]; o[id] = { x: r.x, y: r.y, dir: r.dir, alive: r.alive }; } return { t: +this.t.toFixed(2), tick: this.tick, riders: o }; },
    scores() { return rankBy(this.ids, id => { const r = this.riders[id]; return r.alive ? 1e6 : r.diedAt; }); }
  };
  const GAMES = { 'tap-race': TapRace, 'air-hockey': AirHockey, 'light-trails': LightTrails };

  // ------------------------------------------------------------------ adapter / lifecycle
  function Adapter(opts) { opts = opts || {}; this.seed = opts.seed >>> 0 || 1; this.n = 0; this.sessions = {}; this.rewarded = new Set(); this.log = []; this.reward = opts.reward || [{ cash: 300, xp: 30 }, { cash: 150, xp: 20 }, { cash: 80, xp: 12 }, { cash: 0, xp: 8 }]; this.disposed = false; }
  Adapter.prototype.start = function (gameId, participants, o) {
    if (this.disposed) throw new Error('adapter disposed'); o = o || {}; const proto = GAMES[gameId]; if (!proto) throw new Error('unknown game ' + gameId);
    const ids = Array.from(new Set(participants)); if (ids.length < Math.min(proto.minPlayers, 1) || ids.length > proto.maxPlayers) throw new Error('participant count not supported');
    const bots = []; if (ids.length < proto.minPlayers) { const mp = proto.minPlayers; for (let i = ids.length; i < mp; i++) { const b = 'bot' + (i - ids.length + 1); ids.push(b); bots.push(b); } }
    const seed = (this.seed + (++this.n) * 7919) >>> 0, matchId = 'mg-' + gameId + '-' + seed.toString(36) + '-' + this.n;
    const game = Object.create(proto).init(ids, seed); (o.bots || bots).forEach(b => { if (!ids.includes(b)) ids.push(b); }); if (game.setBots) game.setBots(o.bots || bots, seed);
    const s = { matchId, gameId, game, participants: Array.from(new Set(participants)), ids, state: 'running', wall: 0, limit: (proto.duration || 60) + (proto.SUDDEN || 0) + 5, result: null };
    this.sessions[matchId] = s; this.log.push({ matchId, ev: 'start', ids }); return matchId;
  };
  Adapter.prototype.input = function (matchId, pid, action) { const s = this.sessions[matchId]; if (!s || s.state !== 'running' || !s.participants.includes(pid)) return false; return !!s.game.input(pid, action); };
  Adapter.prototype.tick = function (matchId, dt) { const s = this.sessions[matchId]; if (!s || s.state !== 'running') return s ? s.state : 'unknown'; s.wall += dt; s.game.step(dt); if (s.game.over()) return this.finish(matchId, 'complete'); if (s.wall > s.limit) return this.finish(matchId, 'timeout'); return 'running'; };
  Adapter.prototype.finish = function (matchId, reason) { const s = this.sessions[matchId]; if (!s || s.state !== 'running') return s ? s.state : 'unknown'; s.state = 'finished'; const ranking = s.game.scores(); s.result = { matchId, game: s.gameId, reason, ranking: ranking.filter(r => s.participants.includes(r.id)), allRanking: ranking }; this.log.push({ matchId, ev: 'finish', reason }); return 'finished'; };
  Adapter.prototype.cancel = function (matchId, why) { const s = this.sessions[matchId]; if (!s || s.state !== 'running') return false; s.state = 'cancelled'; s.result = { matchId, game: s.gameId, reason: 'cancelled:' + (why || ''), ranking: [], allRanking: [] }; this.log.push({ matchId, ev: 'cancel' }); return true; };
  Adapter.prototype.snapshot = function (matchId) { const s = this.sessions[matchId]; return s ? { matchId, state: s.state, game: s.game.snapshot() } : null; };
  Adapter.prototype.result = function (matchId) { const s = this.sessions[matchId]; return s ? s.result : null; };
  // rewards: exactly once per matchId; cancelled/unfinished matches yield nothing; payout by rank (ties share the better rank)
  Adapter.prototype.claimReward = function (matchId) {
    const s = this.sessions[matchId]; if (!s || s.state !== 'finished' || this.rewarded.has(matchId)) return null; this.rewarded.add(matchId);
    return s.result.ranking.map(r => { const t = this.reward[Math.min(r.rank, this.reward.length) - 1]; return { id: r.id, rank: r.rank, cash: t.cash, xp: t.xp }; });
  };
  Adapter.prototype.dispose = function () { this.disposed = true; this.sessions = {}; };
  return { Adapter, GAMES, rng, rankBy, list: () => Object.values(GAMES).map(g => ({ id: g.id, title: g.title, minPlayers: g.minPlayers, maxPlayers: g.maxPlayers })) };
});
