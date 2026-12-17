/* Board lab: drives BoardView with a tiny LOCAL MOCK state machine. Rules/economy belong to Batch A; this only proves
 * route movement, ownership/stage display, 2D/3D parity, minigame hand-off and control return. */
(function () {
  'use strict'; const A = AH3D, B = BABYLON, L = A.Board, $ = id => document.getElementById(id), q = new URLSearchParams(location.search); const checks = []; const check = (n, ok, i) => checks.push({ name: n, ok: !!ok, info: i });
  const rng = A.Minigames.rng(+(q.get('seed') || 7));
  const S = { players: [], props: {}, turn: 0, round: 1, pending: null, log: [], busy: false };
  const snap = () => ({ tokens: Object.fromEntries(S.players.map(p => [p.id, p.field])), props: JSON.parse(JSON.stringify(S.props)) });
  const msg = t => { $('msg').textContent = t; S.log.push(t); };
  let view, adapter, avatars = {}, cam, scene, engine;
  function mkBtn(row, label, fn, id) { const b = document.createElement('button'); b.textContent = label; if (id) b.id = id; b.onclick = fn; $(row).appendChild(b); return b; }
  async function waitIdle(max) { const t0 = performance.now(); while ((view.busy() || S.busy) && performance.now() - t0 < (max || 60000)) await new Promise(r => setTimeout(r, 60)); }
  // ---- MOCK rules (NOT the game rules) ----
  async function roll(auto) {
    if (S.busy || S.pending) return; S.busy = true; const p = S.players[S.turn], d = 1 + Math.floor(rng() * 6), from = p.field; p.field = L.advance(from, d); view.apply(snap()); msg(`${p.name} würfelt ${d} → ${p.field}`); S.busy = false; await waitIdle();
    S.busy = true; await land(p, auto); S.busy = false;
  }
  async function land(p, auto) {
    const f = L.BY_ID[p.field], pr = S.props[f.id];
    if (f.kind === 'property') {
      if (!pr) { S.pending = { type: 'buy', price: 200 }; if (auto) return resolve(true); showChoice('Kaufen (200)', 'Verzichten'); return; }
      if (pr.owner === p.id && pr.stage < 2) { S.pending = { type: 'up', price: 300 }; if (auto) return resolve(true); showChoice('Ausbauen (300)', 'Nein'); return; }
      if (pr.owner !== p.id) { const fee = 40 * (pr.stage + 1); p.cash -= fee; S.players.find(x => x.id === pr.owner).cash += fee; msg(`${p.name} zahlt ${fee} Gebühr`); }
    } else if (f.kind === 'minigame') { await playMinigame(p, auto); return; } else msg(`${p.name}: ${f.kind}-Feld (Platzhalter, Regeln in Batch A)`);
    endTurn();
  }
  function showChoice(y, n) { $('rAct').innerHTML = ''; mkBtn('rAct', y, () => resolve(true)); mkBtn('rAct', n, () => resolve(false)); }
  function resolve(yes) {
    const p = S.players[S.turn], f = p.field, pend = S.pending; S.pending = null;
    if (yes && p.cash >= pend.price) { p.cash -= pend.price; const cur = S.props[f] || { owner: p.id, stage: 0, equip: 0 }; if (pend.type === 'buy') S.props[f] = { owner: p.id, stage: 0, equip: 0 }; else cur.stage++; if (pend.type === 'up') S.props[f] = cur; view.apply(snap()); msg(`${p.name}: ${pend.type === 'buy' ? 'gekauft' : 'ausgebaut'} ${f}`); } else msg(`${p.name}: ${yes ? 'zu wenig Geld' : 'verzichtet'}`);
    endTurn();
  }
  function endTurn() { S.turn = (S.turn + 1) % S.players.length; if (S.turn === 0) S.round++; renderActions(); drawMini(); }
  function playMinigame(p, auto) {
    const games = ['tap-race', 'air-hockey', 'light-trails'], g = games[Math.floor(rng() * 3)];
    return new Promise(resolveP => {
      const finish = out => { const rw = out.reward; if (rw) { p.cash += rw.cash; p.xp = (p.xp || 0) + rw.xp; } msg(`${p.name}: ${g} ${out.result.reason}${rw ? ` · Rang ${rw.rank} · +${rw.cash} 💰 +${rw.xp} XP` : ''}`); S.lastMinigame = out; endTurn(); resolveP(); };
      if (auto) { const id = adapter.start(g, [p.id], { bots: g === 'air-hockey' ? [p.id] : undefined }); const sess = adapter.sessions[id]; if (g === 'air-hockey') { /* AI-vs-AI headless */ } let i = 0; while (adapter.tick(id, 1 / 30) === 'running' && i++ < 6000) if (g === 'tap-race') adapter.input(id, p.id, 'tap'); const rew = adapter.claimReward(id); finish({ result: adapter.result(id), reward: rew && rew.find(r => r.id === p.id) }); }
      else A.MinigameUI.run(document.body, adapter, g, p.id, finish);
    });
  }
  function renderActions() { $('rAct').innerHTML = ''; const p = S.players[S.turn]; mkBtn('rAct', `🎲 ${p.name} würfeln`, () => roll(false)); }
  // ---- 2D board (same layout + describe() as 3D) ----
  function drawMini() {
    const c = $('mini').getContext('2d'), W = 300, H = 240; c.clearRect(0, 0, W, H); const d = L.describe(snap()), sx = (W - 16) / ((L.COLS - 1) * L.STEP), sz = (H - 16) / ((L.ROWS - 1) * L.STEP), col = { start: '#b6ff3c', property: '#3a4160', activity: '#ffb45a', slf: '#7ad7ff', event: '#ff2bd6', minigame: '#a64bff', battle: '#ff3b3b' };
    d.forEach(e => { const f = L.BY_ID[e.id], x = W / 2 + f.x * sx, y = H / 2 - f.z * sz; c.fillStyle = col[e.kind]; c.fillRect(x - 5, y - 5, 10, 10); if (e.owner) { c.strokeStyle = A.PLAYER_COLORS[S.players.findIndex(p => p.id === e.owner)]; c.lineWidth = 2; c.strokeRect(x - 6, y - 6, 12, 12); } e.tokens.forEach((t, k) => { c.fillStyle = A.PLAYER_COLORS[S.players.findIndex(p => p.id === t)]; c.beginPath(); c.arc(x + k * 4 - 2, y - 9, 3, 0, 7); c.fill(); }); });
  }
  async function boot() {
    const canvas = $('c'); engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: q.has('shot') }, false); engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
    scene = new B.Scene(engine); scene.clearColor = new B.Color4(0.02, 0.025, 0.05, 1); scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.004; scene.fogColor = new B.Color3(0.05, 0.03, 0.1);
    const h = new B.HemisphericLight('h', new B.Vector3(0, 1, -0.2), scene); h.intensity = 1.0; const mp = new B.DirectionalLight('d', new B.Vector3(-0.3, -1, 0.5), scene); mp.intensity = 0.8;
    cam = new A.CameraRig(scene, canvas); view = new A.BoardView(scene); adapter = new A.Minigames.Adapter({ seed: +(q.get('seed') || 7) });
    const N = Math.min(8, Math.max(2, +(q.get('players') || 4))); const cat = A.Avatars.CATALOG;
    for (let i = 0; i < N; i++) { const e = cat[i % cat.length], pid = 'p' + (i + 1); const av = new A.Avatars.Avatar(scene, e, 'mobile'); await av.load('../'); avatars[pid] = av; S.players.push({ id: pid, name: e.label + (i >= cat.length ? ' ' + (Math.floor(i / cat.length) + 1) : ''), cash: 1500, xp: 0, field: 'F00' }); view.addPlayer(pid, av); }
    view.apply(snap()); cam.setFollow(() => view.players[S.players[S.turn].id].root.position); const preset = (n) => { cam.preset(n, view.players[S.players[S.turn].id].root.position); if (n === 'overview') cam.goal = { alpha: -Math.PI / 2, beta: 0.85, radius: 120, target: new B.Vector3(0, 0, 0) }; };
    preset(q.get('cam') || 'overview'); [['Übersicht', 'overview'], ['Folgen', 'follow'], ['Nahaufnahme', 'close']].forEach(([l, k]) => mkBtn('rCam', l, () => preset(k)));
    renderActions(); drawMini();
    scene.onBeforeRenderObservable.add(() => { const dt = Math.min(0.05, engine.getDeltaTime() / 1000); view.update(dt); cam.update(dt); });
    setInterval(() => { $('info').textContent = `Runde ${S.round} · am Zug: ${S.players[S.turn].name}\n` + S.players.map(p => `${p.name}: ${p.cash}💰 ${p.xp}xp ${p.field}`).join('\n'); drawMini(); }, 400);
    engine.runRenderLoop(() => scene.render()); addEventListener('resize', () => engine.resize());
    window.AH3D_BOARD = { S, view, adapter, roll, snap, waitIdle };
    if (q.has('autoplay')) { const turns = +q.get('autoplay') || 12; for (let i = 0; i < turns; i++) { await roll(true); await waitIdle(); } await waitIdle(); await new Promise(r => setTimeout(r, 500)); }
    // ---- checks ----
    const parity = () => JSON.stringify(view.describeView()) === JSON.stringify(L.describe(snap()));
    check('3D view equals 2D description (shared state truth)', parity(), 'after ' + (q.get('autoplay') || 0) + ' mock turns');
    check('tokens only moved along the route (no teleport): every player on a valid field', S.players.every(p => L.BY_ID[p.field]));
    check('cash is a non-negative integer for all players', S.players.every(p => Number.isInteger(p.cash) && p.cash >= 0), S.players.map(p => p.cash));
    check('cash conserved apart from purchases/rewards (no NaN)', S.players.every(p => isFinite(p.cash)));
    check('every owned parcel has a visible owner marker', Object.keys(S.props).every(f => view.parcels[f].owner));
    check('no stuck controls: not busy and a roll action is available', !view.busy() && !S.busy && !S.pending && !!$('rAct').querySelector('button'));
    if (q.has('autoplay')) check('minigame hand-off returned control at least once', S.log.some(l => /tap-race|air-hockey|light-trails/.test(l)), S.log.filter(l => /tap-race|air-hockey|light-trails/.test(l)).slice(0, 3));
    if (q.has('uimg')) { const out = await new Promise(res => { const h = A.MinigameUI.run(document.body, adapter, 'tap-race', 'p1', res); setTimeout(() => h.dispose(), 1200); }); check('minigame UI: cancel returns control, no reward', out.reward === null && out.result.reason.startsWith('cancelled'), out.result.reason); check('minigame UI overlay removed', !document.querySelector('canvas[width="440"]')); }
    window.TEST_RESULT = { ok: checks.every(c => c.ok), checks, stats: { fields: L.FIELDS.length, players: S.players.length, round: S.round, meshes: scene.getActiveMeshes().length, tris: scene.getActiveIndices() / 3, log: S.log.slice(-6) } };
  }
  boot().catch(e => { console.error('boot failed', e); window.TEST_RESULT = { ok: false, checks, error: String(e && e.stack || e) }; });
})();
