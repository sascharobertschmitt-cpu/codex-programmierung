/* AFTERHOURS District — offline hot-seat turn loop, HUD and test API on top of the visual layer.
 * The view only renders DV3State snapshots (mock adapter); no authority lives in meshes or input. */
(async () => {
  'use strict';
  const B = BABYLON, DV = DV3, S = DV3State, q = new URLSearchParams(location.search), $ = s => document.querySelector(s);
  const PCOL = ['#46e6ff', '#b6ff3c', '#d65bff', '#ffb347'], PNAME = ['Mika', 'Jo', 'Sasha', 'Ren'];
  const AV = [{ file: 'raver_m' }, { file: 'diva_f' }, { file: 'lean_f' }, { file: 'brute_m' }];
  const OFF = [[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]];
  try {
    const app = await DV.boot(), scene = app.scene, world = app.world;
    await DV.buildCorners(scene, app.kit, world, null);
    const nPlayers = Math.min(4, Math.max(2, +q.get('players') || 4));
    const g = S.newGame(Array.from({ length: nPlayers }, (_, i) => ({ name: PNAME[i], avatar: AV[i].file, color: PCOL[i] })), { seed: +q.get('seed') || 7 });
    app.game = g;
    const fieldById = Object.fromEntries(world.fields.map(f => [f.id, f]));
    const late = q.get('avlate') === '1'; // ?avlate=1: avatars stream in after the world is on screen (default off = unchanged behaviour)
    const avatars = await Promise.all(g.players.map((p, i) => DV.loadAvatar(scene, AV[i], PCOL[i], { lod: q.get('lod') || 'mobile', scale: 1.5, defer: late })));
    app.avatars = avatars;
    const spot = (pi, id) => { const f = fieldById[id]; return { x: f.pos[0] + OFF[pi][0], y: .15, z: f.pos[1] + OFF[pi][1] }; };
    avatars.forEach((a, i) => { const p = spot(i, S.ROUTE[g.players[i].pos]); a.place(p.x, p.y, p.z); a.face(0); });
    // doorman NPC at the Einlass: the fourth look stands guard (only in 2-3 player games)
    let door = null;
    if (nPlayers < 4) { door = await DV.loadAvatar(scene, AV[3], '#c3ef79', { lod: q.get('lod') || 'mobile', scale: 1.5, defer: late }); door.place(-21.5 + 4.2, .15, -11.5 - 2.4); door.face(-.6); door.ring.setEnabled(false); door.play('Idle'); }

    /* ---------- render snapshot -> visuals ---------- */
    function render() {
      const snap = S.snapshot(g);
      for (const id in app.lots) { const l = app.lots[id], st = snap.lots[id], o = st.owner; l.setState({ stage: st.stage, equip: st.equip, owner: o, ownerColor: o != null ? PCOL[o] : null }); world.tiles[id].setOwner(o != null ? PCOL[o] : null); l.board.setEnabled(st.stage === 0); }
      avatars.forEach((a, i) => { a.arrow.setEnabled(i === g.turn); a.ring.scaling.setAll((i === g.turn ? 1.25 : .85) / 1.5); });
      ui(snap); return snap;
    }
    /* ---------- HUD ---------- */
    if (q.get('hud') === '0') document.body.classList.add('nohud');
    const hud = document.createElement('div'); hud.innerHTML = `
      <div class="brand"><b>AFTERHOURS</b><i>OWN THE NIGHT.</i></div><div id="players"></div>
      <div id="cams"><button class="btn" id="bQ">Qualität: ${app.tier}</button><button class="btn" id="bOver">Übersicht</button><button class="btn on" id="bFollow">Folgen</button><button class="btn" id="bClose">Nah</button><button class="btn" id="bIn">Innen</button><button class="btn" id="bAuto">Auto</button></div>
      <div id="interior">KESSELHAUS · INNEN</div><div id="toast"></div><div id="dice"></div>
      <div id="dock"><div id="card"></div><div class="row" id="act"></div></div>`; document.body.append(hud);
    const el = { players: $('#players'), card: $('#card'), act: $('#act'), dice: $('#dice'), toast: $('#toast') };
    const toast = t => { const d = document.createElement('div'); d.textContent = t; el.toast.append(d); setTimeout(() => d.remove(), 3300); };
    function ui(snap) {
      el.players.innerHTML = snap.players.map((p, i) => { const n = Object.values(snap.lots).filter(l => l.owner === i).length; return `<div class="pl ${i === snap.turn ? 'act' : ''}" style="--c:${PCOL[i]}"><i class="dot"></i><span class="n">${p.name}<small>${n} Lokal${n === 1 ? '' : 'e'} · Runde ${snap.round}</small></span><b class="cash">${p.cash} €</b></div>`; }).join('');
      const p = snap.players[snap.turn], id = S.ROUTE[p.pos], f = fieldById[id], lot = snap.lots[id], opt = S.options(g);
      if (snap.phase === 'roll') { el.card.classList.remove('show'); el.act.innerHTML = `<button class="btn main" id="bRoll" ${busy || auto ? 'disabled' : ''}>${p.name} · WÜRFELN</button>`; $('#bRoll').onclick = () => turnRoll(); return; }
      const lab = f.kind === 'lot' ? DV.VENUES[f.venue].name : f.label, owner = lot && lot.owner != null ? snap.players[lot.owner] : null;
      let body = '';
      if (lot) {
        body = `<div class="steps">${S.STAGE_NAMES.map((n, k) => `<i class="${lot.stage > k ? 'done' : lot.stage === k ? 'now' : ''}">${n}</i>`).join('')}</div>` +
          `<div class="sub">Ausstattung<span class="pips">${[1, 2, 3].map(k => `<u class="${lot.equip >= k ? 'on' : ''}"></u>`).join('')}</span>${owner ? ` · Besitzer <b style="color:${PCOL[owner.id]}">${owner.name}</b> · Eintritt ${S.rentOf(lot)} €` : ' · frei'}</div>`;
      } else body = `<div class="sub">${({ gate: 'Einlass: Bonus beim Überqueren +' + S.PASS_BONUS + ' €', duel: 'Duell-Ring (Platzhalter, keine Regel)', event: 'Open-Air-Bühne (Platzhalter, keine Regel)', arcade: 'Minigame-Halle (Platzhalter)' })[f.kind]}</div>`;
      el.card.innerHTML = `<h3>${lab}</h3>` + body; el.card.classList.add('show');
      const b = [];
      if (opt.buy) b.push(`<button class="btn buy" data-a="buy">Kaufen · ${opt.buy.cost} €</button>`);
      if (opt.upgrade) b.push(`<button class="btn up" data-a="upgrade">${S.STAGE_NAMES[opt.upgrade.to]} bauen · ${opt.upgrade.cost} €</button>`);
      if (opt.equip) b.push(`<button class="btn eq" data-a="equip">Ausstattung ${opt.equip.to} · ${opt.equip.cost} €</button>`);
      b.push(`<button class="btn main" data-a="end" ${busy ? 'disabled' : ''}>Zug beenden</button>`); el.act.innerHTML = b.join('');
      el.act.querySelectorAll('button').forEach(x => x.onclick = () => action(x.dataset.a));
    }
    let busy = false, auto = false, mode = 'follow', interior = false;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const curAv = () => avatars[g.turn];
    function followHalf() { const r = app.engine.getRenderWidth() / app.engine.getRenderHeight(); return Math.max(11, 12 / r); }
    function follow() { mode = 'follow'; app.camState.follow = curAv().root.position; app.frame('follow', null, followHalf()); app.camState.zoom = 1; mark(); }
    function overview() { mode = 'overview'; app.camState.follow = null; app.frame('overview'); mark(); }
    function close(pointId) { mode = 'close'; app.camState.follow = null; const f = fieldById[pointId || S.ROUTE[S.cur(g).pos]], c = f.lot ? lotCenter(f) : { x: f.pos[0], z: f.pos[1] }; app.frame('close', new B.Vector3(c.x, 3, c.z), 11); app.camState.zoom = 1; mark(); }
    function lotCenter(f) { const r = app.lots[f.id].root.position; return { x: r.x, z: r.z }; }
    function mark() { for (const [id, m] of [['#bOver', 'overview'], ['#bFollow', 'follow'], ['#bClose', 'close']]) $(id).classList.toggle('on', mode === m); }
    async function celebrate(i, clip) { const a = avatars[i]; a.play(clip, { loop: false }); await sleep(1700); a.play('Idle'); }
    async function turnRoll(forced) {
      if (busy || g.phase !== 'roll') return; busy = true; const i = g.turn, a = avatars[i]; follow(); render();
      const res = S.roll(g, forced); el.dice.textContent = res.roll; el.dice.classList.add('show'); await sleep(650); el.dice.classList.remove('show');
      const pts = res.path.map(id => spot(i, id)); await DV.walkAvatar(scene, a, pts, 11); a.face(Math.PI * -.25 + (i - 1.5) * .3);
      for (const e of res.events) { if (e.type === 'pass') toast(`${g.players[i].name}: Einlass-Bonus +${e.amount} €`); if (e.type === 'rent') { toast(`${g.players[i].name} zahlt ${e.amount} € Eintritt an ${g.players[e.to].name}`); a.play('Hit_reaction', { loop: false }); await sleep(900); a.play('Idle'); } }
      busy = false; render(); if (auto) await autoAct();
    }
    async function action(kind) {
      if (busy) return; busy = true; const i = g.turn;
      try {
        if (kind === 'buy') { S.buy(g); render(); toast(`${g.players[i].name} kauft ${DV.VENUES[fieldById[S.ROUTE[g.players[i].pos]].venue].name}`); await celebrate(i, 'Cheer'); }
        else if (kind === 'upgrade') { const r = S.upgrade(g); render(); toast(`${S.STAGE_NAMES[r.stage]} eröffnet`); await celebrate(i, r.stage === 2 ? 'Dance' : 'Cheer'); }
        else if (kind === 'equip') { const r = S.equip(g); render(); toast(`Ausstattung Stufe ${r.equip}`); await celebrate(i, 'Cheer'); }
        else if (kind === 'end') { S.endTurn(g); busy = false; render(); follow(); if (auto) await turnRoll(); return; }
      } catch (e) { toast(e.message); }
      busy = false; render(); if (auto && kind !== 'end') await autoAct();
    }
    async function autoAct() { // simple bot: buy > upgrade > equip, then end turn
      await sleep(500); const o = S.options(g); if (o.buy) return action('buy'); if (o.upgrade) return action('upgrade'); if (o.equip) return action('equip'); return action('end');
    }
    /* ---------- camera + tools ---------- */
    $('#bOver').onclick = overview; $('#bFollow').onclick = follow; $('#bClose').onclick = () => close();
    $('#bAuto').onclick = e => { auto = !auto; e.target.classList.toggle('on', auto); if (auto && g.phase === 'roll' && !busy) turnRoll(); else if (auto && !busy) autoAct(); };
    $('#bQ').onclick = () => { const t = { high: 'mid', mid: 'low', low: 'high' }[app.tier]; const u = new URL(location.href); u.searchParams.set('tier', t); location.href = u.toString(); };
    $('#bIn').onclick = () => toggleInterior();
    addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (g.phase === 'roll') turnRoll(); else if (!busy) action('end'); } if (e.key === 'b') action('buy'); if (e.key === 'u') action('upgrade'); if (e.key === 'e') action('equip'); });
    // tap a lot or tile: inspect it
    let downAt = null; scene.getEngine().getRenderingCanvas().addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY, performance.now()]);
    scene.getEngine().getRenderingCanvas().addEventListener('pointerup', e => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8 || interior) return;
      const pk = scene.pick(e.clientX, e.clientY, m => m === world.land || (m.metadata && m.metadata.field)); if (!pk.hit) return; const p = pk.pickedPoint;
      let best = null; for (const f of world.fields) { if (f.kind !== 'lot') continue; const r = app.lots[f.id].root.position, dx = Math.abs(p.x - r.x), dz = Math.abs(p.z - r.z), v = DV.VENUES[f.venue], hw = (f.lot.yaw ? v.D : v.W) / 2 + 1.5, hd = (f.lot.yaw ? v.W : v.D) / 2 + 1.5; if (dx < hw && dz < hd) best = f; }
      if (!best) for (const f of world.fields) if (Math.hypot(p.x - f.pos[0], p.z - f.pos[1]) < 2.4) best = f;
      if (best) { mode = 'close'; app.camState.follow = null; const c = best.lot ? lotCenter(best) : { x: best.pos[0], z: best.pos[1] }; app.frame('close', new B.Vector3(c.x, 3, c.z), 11); mark(); toast(best.kind === 'lot' ? `${DV.VENUES[best.venue].name} · ${S.STAGE_NAMES[g.lots[best.id].stage]}` : best.label); }
    });

    /* ---------- club interior (separate cutaway room, same scene, far away) ---------- */
    let interiorBuilt = null;
    async function toggleInterior() {
      interior = !interior; $('#interior').classList.toggle('show', interior); $('#bIn').classList.toggle('on', interior);
      if (interior) { if (!interiorBuilt) interiorBuilt = await DV.buildInterior(scene, app.kit, app, avatars); app.interior = interiorBuilt; app.camState.follow = null; app.cam.alpha = -Math.PI * .75; app.cam.beta = .97; app.frame('close', interiorBuilt.center, 8.5); app.camState.zoom = 1; interiorBuilt.setVisible(true); }
      else { if (interiorBuilt) interiorBuilt.setVisible(false); follow(); }
    }
    /* ---------- test/demo API ---------- */
    app.api = { roll: f => turnRoll(f), action, render, view: (m, id) => m === 'overview' ? overview() : m === 'follow' ? follow() : m === 'interior' ? toggleInterior() : close(id), toast, game: g, setAuto: v => { auto = v; }, busy: () => busy, sleep,
      cheat: (id, st, eq, owner) => { const l = g.lots[id]; l.stage = st; l.equip = eq; l.owner = owner; render(); }, teleport: (pi, id) => { g.players[pi].pos = S.ROUTE.indexOf(id); const p = spot(pi, id); avatars[pi].place(p.x, p.y, p.z); render(); } };
    if (q.get('only')) for (const id in app.lots) if (id !== q.get('only')) for (const k in app.lots[id].groups) app.lots[id].groups[k].forEach(m => m.dispose()); // reference shots: isolate one lot
    // debug presets for screenshots: ?stage=..&equip=.. sets every lot; ?focus=f08 frames it
    if (q.get('stage')) for (const id in g.lots) { g.lots[id].stage = +q.get('stage'); g.lots[id].equip = +q.get('equip') || 0; g.lots[id].owner = +(q.get('owner') || 0) % nPlayers; }
    if (q.get('demo')) { const D = { f01: [0, 0, 0], f02: [1, 0, 1], f04: [2, 1, 2], f05: [1, 1, 3], f07: [2, 2, 0], f08: [2, 3, 1], f09: [1, 0, 2] }; for (const id in D) { const l = g.lots[id]; l.stage = D[id][0]; l.equip = D[id][1]; l.owner = D[id][2] % nPlayers; } }
    render(); app.engine.runRenderLoop(() => scene.render());
    if (late) { busy = true; render(); const pend = avatars.concat(door ? [door] : []).map(a => a.ready); app.avatarsReady = Promise.all(pend).then(() => { busy = false; if (window.PHASES) PHASES.marks.avatarsDone = performance.now(); render(); }); }
    if (q.get('at')) { const [ax, az] = q.get('at').split(',').map(Number); app.cam.alpha = +(q.get('alpha') || app.cam.alpha); app.cam.beta = +(q.get('beta') || app.cam.beta); mode = 'close'; app.frame('close', new B.Vector3(ax, 0, az), +q.get('half') || 10); app.camState.target.copyFrom(app.camState.goal); app.camState.half = app.camState.goalHalf; mark(); }
    else if (q.get('focus')) { app.cam.alpha = +(q.get('alpha') || app.cam.alpha); app.cam.beta = +(q.get('beta') || app.cam.beta); close(q.get('focus')); app.camState.half = app.camState.goalHalf = +q.get('half') || 11; app.camState.target.copyFrom(app.camState.goal); }
    else if (q.get('view') === 'overview') { overview(); app.camState.half = app.camState.goalHalf; app.camState.target.copyFrom(app.camState.goal); } else { follow(); }
    if (q.get('view') === 'interior') toggleInterior();
    $('#status').textContent = `ok · ${app.tier}`;
    window.TEST_RESULT = { ok: true, buildMs: app.lots._buildMs, avatars: avatars.map(a => ({ f: a.entry.file, tris: a.stats.tris, fb: a.fallback, clips: (a.stats.clips || []).length })) };
  } catch (e) { console.error(e); const s = $('#status'); if (s) s.textContent = 'Fehler: ' + e.message; window.TEST_RESULT = { ok: false, error: String(e && e.stack || e) }; }
})();
