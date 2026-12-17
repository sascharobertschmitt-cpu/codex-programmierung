/* AFTERHOURS minigame overlay: runs a game through the AH3D.Minigames adapter, touch + keyboard, always returns control. */
(function (G) {
  'use strict';
  const MG = G.AH3D.Minigames;
  function run(host, adapter, gameId, humanId, done) {
    const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:20;background:#05060df2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#e9ecff;font:700 14px system-ui;touch-action:none;padding:12px';
    const title = document.createElement('div'); title.style.cssText = 'font:900 18px "Arial Black",Impact;letter-spacing:.12em'; title.textContent = MG.GAMES[gameId].title.toUpperCase(); const hint = document.createElement('div'); hint.style.cssText = 'font:12px system-ui;color:#9fb0ff;text-align:center'; const cv = document.createElement('canvas'); cv.width = 440; cv.height = 264; cv.style.cssText = 'width:min(94vw,520px);border:1px solid #2c3260;border-radius:12px;background:#080a16;touch-action:none';
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:10px'; const mk = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'min-height:56px;min-width:110px;border-radius:12px;border:1px solid #00e5ff;background:#10142b;color:#fff;font:900 16px system-ui'; b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }); bar.appendChild(b); return b; };
    const cancel = document.createElement('button'); cancel.textContent = 'Abbrechen'; cancel.style.cssText = 'border:1px solid #444a78;background:transparent;color:#9fb0ff;border-radius:10px;padding:8px 14px;font:700 12px system-ui';
    el.append(title, hint, cv, bar, cancel); document.body.appendChild(el); const c = cv.getContext('2d');
    const id = adapter.start(gameId, [humanId]); const g = adapter.sessions[id].game; let last = performance.now(), raf = 0, finished = false;
    const keys = e => { if (gameId === 'tap-race' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); adapter.input(id, humanId, 'tap'); } if (gameId === 'light-trails') { if (e.code === 'ArrowLeft' || e.code === 'KeyA') adapter.input(id, humanId, 'left'); if (e.code === 'ArrowRight' || e.code === 'KeyD') adapter.input(id, humanId, 'right'); } };
    addEventListener('keydown', keys);
    if (gameId === 'tap-race') { hint.textContent = 'So oft wie möglich tippen (Leertaste oder Button)!'; mk('TAP!', () => adapter.input(id, humanId, 'tap')).style.minWidth = '60vw'; }
    if (gameId === 'light-trails') { hint.textContent = 'Links/Rechts lenken (← → oder A D). Nicht in Spuren fahren!'; mk('◀ Links', () => adapter.input(id, humanId, 'left')); mk('Rechts ▶', () => adapter.input(id, humanId, 'right')); }
    if (gameId === 'air-hockey') { hint.textContent = 'Schläger mit Finger/Maus bewegen. Erster mit 3 Toren gewinnt.'; const mv = e => { const r = cv.getBoundingClientRect(); adapter.input(id, humanId, { x: (e.clientX - r.left) / r.width * g.W, y: (e.clientY - r.top) / r.height * g.H }); }; cv.addEventListener('pointerdown', mv); cv.addEventListener('pointermove', mv); }
    function draw() {
      const s = adapter.snapshot(id).game; c.fillStyle = '#080a16'; c.fillRect(0, 0, 440, 264);
      if (gameId === 'tap-race') { const ids = Object.keys(s.taps), mx = Math.max(10, ...Object.values(s.taps)); ids.forEach((k, i) => { const w = s.taps[k] / mx * 360; c.fillStyle = k === humanId ? '#00e5ff' : '#a64bff'; c.fillRect(60, 20 + i * 28, w, 20); c.fillStyle = '#fff'; c.font = '12px system-ui'; c.fillText(k === humanId ? 'Du' : k, 8, 35 + i * 28); c.fillText(String(s.taps[k]), 66 + w, 35 + i * 28); }); c.fillStyle = '#b6ff3c'; c.fillText((g.duration - s.t).toFixed(1) + ' s', 390, 250); }
      if (gameId === 'air-hockey') { const k = 440 / g.W; c.strokeStyle = '#2c3260'; c.strokeRect(0, 0, 440, 264); c.beginPath(); c.moveTo(220, 0); c.lineTo(220, 264); c.stroke(); const gy = (g.H - g.GOAL) / 2 * k; c.fillStyle = '#ff2bd6'; c.fillRect(0, gy, 4, g.GOAL * k); c.fillRect(436, gy, 4, g.GOAL * k); for (const pid of g.ids) { const p = g.pad[pid]; c.fillStyle = pid === humanId ? '#00e5ff' : '#a64bff'; c.beginPath(); c.arc(p.x * k, p.y * k, g.PR * k, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(s.puck.x * k, s.puck.y * k, g.R * k, 0, 7); c.fill(); c.font = '900 20px system-ui'; c.fillText(g.score[g.ids[0]] + ' : ' + g.score[g.ids[1]], 200, 24); }
      if (gameId === 'light-trails') { const k = 440 / g.cols; for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) { const v = g.grid[y * g.cols + x]; if (v >= 0) { c.fillStyle = g.ids[v] === humanId ? '#00e5ff' : ['#ff2bd6', '#b6ff3c', '#ffb45a', '#a64bff', '#7ad7ff', '#ff6a6a', '#fff'][v % 7]; c.fillRect(x * k, y * k, k - 1, k - 1); } } c.fillStyle = '#fff'; c.font = '12px system-ui'; c.fillText(Math.max(0, g.duration - g.t).toFixed(0) + ' s', 400, 254); }
    }
    function end(res) { finished = true; cancelAnimationFrame(raf); removeEventListener('keydown', keys); const rew = adapter.claimReward(id); el.remove(); done({ result: adapter.result(id), reward: rew && rew.find(r => r.id === humanId) || null }); }
    function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; const st = adapter.tick(id, dt); draw(); if (st !== 'running') return end(); raf = requestAnimationFrame(frame); }
    cancel.onclick = () => { if (finished) return; adapter.cancel(id, 'user'); finished = true; cancelAnimationFrame(raf); removeEventListener('keydown', keys); el.remove(); done({ result: adapter.result(id), reward: null }); };
    raf = requestAnimationFrame(frame); return { matchId: id, dispose() { if (!finished) cancel.onclick(); } };
  }
  G.AH3D.MinigameUI = { run };
})(window);
