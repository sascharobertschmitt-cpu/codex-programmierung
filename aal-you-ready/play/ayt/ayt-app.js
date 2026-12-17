/* AFTERHOURS — Handy-Client (Lobby, 2D-Brett mit 40 Feldern, Aktionen, Minispiel, Duell, Endstand).
 * Rendert ausschließlich den Server-Snapshot. Keine Regeln im Client außer Anzeige (Kosten aus der Server-Konfiguration).
 * Die 3D-Ansicht hängt später an dieselbe Funktion render(snap) (siehe HANDOFF "Integration"). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const Board = window.TakeoverBoard, Eco = window.TakeoverEconomy, Chars = window.TakeoverCharacters, Map = window.AytBoardMap;
  const q = new URLSearchParams(location.search);
  const API = q.get('api') || (location.origin + '/api/ayt/');
  const net = window.AytNet.createClient({ base: API, storage: window.localStorage });
  // Einladungsschlüssel zum Anlegen neuer Spiele (nur im Host-Link): aus der Adresse nehmen, nur für diesen Tab merken
  let KEY = null;
  try { if (q.get('key')) sessionStorage.setItem('afterhours-key', q.get('key')); KEY = sessionStorage.getItem('afterhours-key'); } catch (e) { KEY = q.get('key'); }
  window.AYT_NET = net;   // für Tests/Diagnose (nur lesend genutzt)
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ERR = { room_not_found: 'Lobby nicht gefunden', room_full: 'Lobby ist voll (8 Spieler)', game_running: 'Spiel läuft bereits', name_taken: 'Name ist schon vergeben',
    invalid_name: 'Name: 1 bis 24 Zeichen', avatar_taken: 'Avatar ist schon vergeben', not_enough_players: 'Mindestens 2 Spieler', host_only: 'Nur der Host kann das',
    not_your_turn: 'Du bist nicht am Zug', wrong_phase: 'Gerade nicht möglich', stale_revision: 'Stand war veraltet, bitte nochmal', insufficient_funds: 'Zu wenig Geld',
    no_access: 'Kein Zugang zu dieser Lobby', already_submitted: 'Schon abgegeben',
    invite_required: 'Zum Anlegen brauchst du den Host-Link (mit Einladungsschlüssel)', create_disabled: 'Anlegen ist auf diesem Server gesperrt', rate_limited: 'Zu viele Anfragen, kurz warten',
    invalid_code: 'Code ungültig (6 Zeichen)', server_full: 'Server ist gerade voll', too_large: 'Anfrage zu groß' };
  const say = e => ERR[e && e.code] || (e && e.code) || 'Verbindung unterbrochen, bitte nochmal';
  let busy = false, react = null, lastLogRev = -1;
  // ---------- 3D-Ansicht (Standard) mit 2D-Brett als Rückfall ----------
  const SCRIPTS = ['https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/babylon.js', 'https://cdn.jsdelivr.net/npm/babylonjs-loaders@7.54.3/babylonjs.loaders.min.js',
    '../labs/js/dv3-kit.js', '../labs/js/dv3-venues.js', '../labs/js/dv3-venues2.js', '../labs/js/dv3-ref.js', '../labs/js/dv3-ref2.js', '../labs/js/dv3-lots.js',
    '../labs/js/dv3-camera.js', '../labs/js/dv3-avatars.js', 'ayt-3d.js'];
  let want3d = (q.get('view') || localStorage.getItem('afterhours-view') || '3d') === '3d', view3d = null, loading3d = null;
  function loadScript(src) { return new Promise((ok, bad) => { if (document.querySelector('script[data-src="' + src + '"]')) return ok(); const el = document.createElement('script'); el.src = src; el.dataset.src = src; el.onload = ok; el.onerror = () => bad(new Error('Skript fehlt: ' + src)); document.head.append(el); }); }
  function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  function load3d() {
    if (loading3d) return loading3d;
    loading3d = (async () => {
      if (!webgl()) throw new Error('kein WebGL');
      for (const src of SCRIPTS) await loadScript(src);
      view3d = await window.AYT3D.mount($('c3'), { tier: q.get('tier') || undefined, maxFps: +q.get('maxfps') || 0, cull: q.get('cull') !== '0', onStatus: t => { $('v3status').textContent = t; } });
      window.AYT_VIEW = view3d;
      if (q.get('perf') === '1') { await loadScript('ayt-perf.js'); window.AytPerf.install(view3d, net); }   // Messpanel nur auf Wunsch
      if (net.snap) { view3d.render(net.snap); render(net.snap); }
    })().catch(e => { console.error(e); toast('3D-Ansicht nicht verfügbar, 2D-Brett aktiv'); want3d = false; view3d = null; render(net.snap); });
    return loading3d;
  }
  $('viewtoggle').onclick = () => { want3d = !want3d; localStorage.setItem('afterhours-view', want3d ? '3d' : '2d'); if (view3d) view3d.pause(!want3d); render(net.snap); };
  $('b3over').onclick = () => view3d && view3d.setView('overview');
  $('b3follow').onclick = () => view3d && view3d.setView('follow');

  function notice(t) { $('notice').textContent = t || ''; $('notice').classList.toggle('hide', !t); }
  function show(id) { ['entry', 'lobby', 'game'].forEach(s => $(s).classList.toggle('hide', s !== id)); }
  function colorOf(avatarId) { const a = Chars.avatar(avatarId); return a ? a.color : '#999'; }
  async function run(fn) {
    if (busy) return; busy = true; render(net.snap);
    try { await fn(); } catch (e) { toast(say(e)); } finally { busy = false; render(net.snap); }
  }
  function toast(t) { const n = $('net'); n.textContent = t; n.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.add('hide'), 3500); }

  // ---------- Einstieg ----------
  $('name').value = localStorage.getItem('afterhours-name') || '';
  if (q.get('code')) $('joincode').value = q.get('code').toUpperCase();
  function name() { const n = $('name').value.trim(); if (!n) { notice('Bitte zuerst deinen Namen eingeben.'); $('name').focus(); return null; } localStorage.setItem('afterhours-name', n); return n; }
  $('create').onclick = () => { const n = name(); if (n) run(async () => { await net.create(n, undefined, KEY); afterJoin(); }); };
  $('join').onclick = () => { const n = name(), c = $('joincode').value.trim(); if (!n) return; if (c.length !== 6) return notice('Bitte den 6-stelligen Code eingeben.'); run(async () => { await net.join(c, n); afterJoin(); }); };
  function afterJoin() { notice(''); const keep = new URLSearchParams(); ['api', 'perf', 'tier', 'view', 'maxfps', 'cull'].forEach(k => { if (q.get(k) != null) keep.set(k, q.get(k)); });
    history.replaceState(null, '', location.pathname + (keep.toString() ? '?' + keep : '')); net.startPolling(1800); }
  function leave() { if (!confirm('Spiel auf diesem Gerät verlassen? Mit dem Code kannst du nicht als dieselbe Person zurück.')) return; net.stopPolling(); net.leave(); show('entry'); }
  $('leave1').onclick = leave; $('leave2').onclick = leave;

  // ---------- Lobby ----------
  $('start').onclick = () => run(() => net.start());
  $('preset').onchange = e => { const v = e.target.value; run(() => net.setPreset(v)); }; // Wert vor dem Neuzeichnen sichern
  $('share').onclick = () => { const l = $('invite').textContent; (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => toast('Link kopiert'), () => toast(l)); };
  function renderLobby(s) {
    show('lobby');
    const link = location.origin + location.pathname + '?code=' + s.code + (q.get('api') ? '&api=' + encodeURIComponent(q.get('api')) : '');
    $('lcode').textContent = s.code; $('invite').textContent = link; $('invite').href = link;
    $('lcount').textContent = s.members.length + '/8';
    $('lmembers').innerHTML = s.members.map(m => `<li><span><i class="dot ${m.connected ? 'on' : ''}"></i>${esc(m.name)}${m.id === 'm1' ? ' (Host)' : ''}</span><span class="small">${m.avatarId ? esc(Chars.avatar(m.avatarId).name) : 'Avatar offen'}</span></li>`).join('');
    const mine = s.members.find(m => m.id === s.you.memberId);
    $('avatars').innerHTML = Chars.AVATARS.map(a => { const taken = s.members.some(m => m.avatarId === a.id && m.id !== s.you.memberId);
      return `<button data-av="${a.id}" class="${mine && mine.avatarId === a.id ? 'sel' : ''}" style="border-color:${mine && mine.avatarId === a.id ? a.color : ''}" ${taken || busy ? 'disabled' : ''}>${esc(a.name)}<small>${esc(a.tagline)}</small></button>`; }).join('');
    $('avatars').querySelectorAll('button').forEach(b => b.onclick = () => run(() => net.setAvatar(b.dataset.av)));
    $('hostbox').classList.toggle('hide', !s.you.isHost); $('lwait').classList.toggle('hide', s.you.isHost);
    if (document.activeElement !== $('preset')) $('preset').value = s.preset; $('preset').disabled = busy; $('start').disabled = busy || s.members.length < 2;
  }

  // ---------- Spiel ----------
  function cell(i) { const side = Math.floor(i / 10), k = i % 10; return [[11, 1 + k], [11 - k, 11], [1, 11 - k], [1 + k, 1]][side]; } // [row, col] 1-basiert
  function renderBoard(s) {
    const g = s.game, tokens = {};
    g.order.forEach(pid => { const p = g.players[pid]; (tokens[p.pos] = tokens[p.pos] || []).push(p); });
    const cur = g.current && g.players[g.current];
    let html = '';
    Map.FIELDS.forEach(f => {
      const [r, c] = cell(f.index), site = g.sites[f.id], owner = site && site.owner ? g.players[site.owner] : null;
      const tier = site ? ['', 'Bar', 'Club'][site.tier] : '';
      html += `<div class="f k-${f.kind} ${f.kind === 'site' ? 'site' : ''} ${cur && cur.pos === f.index ? 'cur' : ''}" style="grid-row:${r};grid-column:${c};${owner ? 'border-color:' + colorOf(owner.avatarId) : ''}" title="${esc(f.label)}">
        <span class="t">${f.index}</span>${tier ? `<span class="tier">${tier}</span>` : ''}<span>${esc(f.kind === 'site' ? f.name.slice(0, 8) : f.label.slice(0, 7))}</span>
        <span class="tok">${(tokens[f.index] || []).map(p => `<i style="background:${colorOf(p.avatarId)}"></i>`).join('')}</span></div>`;
    });
    const last = g.log[g.log.length - 1];
    html += `<div class="center"><b>${g.phase === 'finished' ? 'Spielende' : esc(cur ? cur.name : '')}</b><span>${esc(last ? last.text : '')}</span></div>`;
    $('board').innerHTML = html;
  }
  function deadlineText(s) {
    if (!s.deadline || s.status !== 'playing') return '';
    const left = Math.max(0, Math.ceil((s.deadline - s.serverNow - (Date.now() - s._recv)) / 1000));
    return left + ' s';
  }
  function act(type, params) { return run(() => net.act(type, params)); }

  function panel(s) {
    const g = s.game, me = s.you.playerId, my = g.players[me], legal = s.legal || [], has = t => legal.filter(a => a.type === t);
    const p = $('panel'), mine = g.current === me;
    let h = '';
    if (g.phase === 'finished') {
      h = '<div class="title">Endstand</div><table><tr><th>#</th><th>Spieler</th><th>Vermögen</th><th>Level</th></tr>' +
        g.result.table.map(r => `<tr><td>${r.rank}</td><td>${esc(g.players[r.playerId].name)}</td><td>${r.netWorth} ¢</td><td>${r.level}</td></tr>`).join('') + '</table>';
    } else if (g.phase === 'minigame' && g.minigame) {
      const done = g.minigame.submitted.indexOf(me) >= 0;
      const isTap = g.pending.gameId === 'tap';
      h = `<div class="title">${isTap ? 'Tap-Rennen' : 'Reaktionsrunde'}</div><div class="small">${g.minigame.submitted.length}/${g.pending.participants.length} fertig</div>`;
      if (done) h += `<div>Abgegeben${g.minigame.mine != null ? ': ' + g.minigame.mine + ' Punkte' : ''}. Warte auf die anderen …</div>`;
      else if (isTap) h += `<button id="tapbtn" class="react ${tap && tap.running ? 'go' : 'wait'}">${tap ? (tap.running ? 'TIPPEN! ' + tap.count : 'Abgabe …') : 'Tippen zum Starten'}</button><div class="small">10 Sekunden so oft wie möglich tippen.</div>`;
      else h += `<button id="react" class="react ${react ? (react.go ? 'go' : 'wait') : ''}">${react ? (react.go ? 'JETZT!' : 'Warten …') : 'Tippen zum Starten'}</button><div class="small">Tippe, sobald das Feld grün wird. Zu früh = 0 Punkte.</div>`;
    } else if (g.phase === 'battle' && g.pending && me in g.pending.choices) {
      const opp = g.pending.a === me ? g.pending.b : g.pending.a;
      h = `<div class="title">Duell gegen ${esc(g.players[opp].name)}</div>`;
      if (g.pending.choices[me] === null) h += `<div class="small">Magie-Ladungen: ${my.charges}</div><div class="btns"><button data-a="battle_choose" data-p='{"useMagic":false}'>Ohne Magie</button><button data-a="battle_choose" data-p='{"useMagic":true}' ${my.charges > 0 ? '' : 'disabled'}>Mit Magie</button></div>`;
      else h += '<div>Gewählt. Warte auf den Gegner …</div>';
    } else if (mine) {
      if (g.phase === 'roll') h = '<div class="title">Du bist dran</div><div class="btns"><button class="primary" data-a="roll">Würfeln</button></div>';
      if (g.phase === 'buy') { const f = Board.field(g.pending.siteId); h = `<div class="title">${esc(f.name)} kaufen?</div><div class="small">Preis ${g.pending.price} ¢ · du hast ${my.cash} ¢</div><div class="btns"><button class="primary" data-a="buy">Kaufen</button><button data-a="decline">Verzichten</button></div>`; }
      if (g.phase === 'manage') {
        const ups = has('upgrade');
        h = '<div class="title">Ausbauen oder Zug beenden</div>' + (ups.length ? '<div class="btns">' + ups.map(a => { const st = g.sites[a.siteId], cost = Eco.upgradeCost(g.config, a.siteId, st.tier);
          return `<button data-a="upgrade" data-p='${JSON.stringify({ siteId: a.siteId })}'>${esc(Board.field(a.siteId).name)} → ${Eco.TIER_NAMES[st.tier + 1]} (${cost} ¢)</button>`; }).join('') + '</div>' : '<div class="small">Kein Ausbau möglich.</div>') +
          '<div class="btns"><button class="primary" data-a="end_turn">Zug beenden</button></div>';
      }
      if (g.phase === 'battle_pick') h = '<div class="title">Duell: Gegner wählen</div><div class="btns">' + has('battle_challenge').map(a => `<button data-a="battle_challenge" data-p='${JSON.stringify({ opponentId: a.opponentId })}'>${esc(g.players[a.opponentId].name)}</button>`).join('') + '<button data-a="battle_skip">Auslassen</button></div>';
    } else {
      const cur = g.players[g.current];
      h = `<div>${esc(cur.name)} ist am Zug${g.phase === 'battle' ? ' (Duell läuft)' : ''}.</div>`;
    }
    const alloc = has('allocate');
    if (alloc.length && g.phase !== 'finished') h += `<div class="title">${my.points} Punkte verteilen</div><div class="btns">` + alloc.map(a => `<button data-a="allocate" data-p='${JSON.stringify({ stat: a.stat })}'>${esc(Chars.CATEGORY_LABELS[a.stat])} (${my.upgrades[a.stat]})</button>`).join('') + '</div>';
    p.innerHTML = h;
    p.querySelectorAll('button[data-a]').forEach(b => { b.disabled = b.disabled || busy; b.onclick = () => act(b.dataset.a, b.dataset.p ? JSON.parse(b.dataset.p) : {}); });
    const rb = $('react'); if (rb) rb.onclick = () => reactTap(g);
    const tb = $('tapbtn'); if (tb) tb.onclick = () => tapPress(g);
  }
  // Reaktionsspiel: Zufallsverzögerung lokal, gemessen mit performance.now(); Server prüft nur Grenzen und rechnet Punkte.
  function reactTap(g) {
    if (!react) { const delay = 1200 + Math.random() * 2300; react = { matchId: g.minigame.matchId, go: false, t0: 0 };
      react.timer = setTimeout(() => { if (!react) return; react.go = true; react.t0 = performance.now(); render(net.snap); }, delay); render(net.snap); return; }
    const r = react; react = null; clearTimeout(r.timer);
    act('minigame_submit', r.go ? { matchId: r.matchId, reactionMs: Math.round(performance.now() - r.t0) } : { matchId: r.matchId, falseStart: true });
  }

  // Tap-Rennen: zählt lokal 10 Sekunden lang, der Server prüft Rate (max. 12/s), Mindestdauer und rechnet die Punkte.
  let tap = null;
  function tapPress(g) {
    if (!tap) {
      tap = { matchId: g.minigame.matchId, count: 0, running: true };
      tap.timer = setTimeout(() => { const t = tap; if (!t) return; t.running = false; render(net.snap); act('minigame_submit', { matchId: t.matchId, taps: t.count }).finally(() => { if (tap === t) tap = null; }); }, 10000);
      render(net.snap); return;
    }
    if (tap.running) { tap.count++; const b = $('tapbtn'); if (b) b.textContent = 'TIPPEN! ' + tap.count; }
  }

  function renderGame(s) {
    show('game');
    const g = s.game, me = s.you.playerId, my = g.players[me];
    if (react && (!g.minigame || g.minigame.matchId !== react.matchId)) { clearTimeout(react.timer); react = null; }
    if (tap && (!g.minigame || g.minigame.matchId !== tap.matchId)) { clearTimeout(tap.timer); tap = null; }
    $('round').textContent = g.phase === 'finished' ? 'Spielende' : `Runde ${Math.min(g.round, g.rounds)}/${g.rounds}`;
    $('turnname').textContent = g.current ? (g.current === me ? 'Du bist dran' : g.players[g.current].name) : '';
    $('me').innerHTML = `<b style="color:${colorOf(my.avatarId)}">${esc(my.name)}</b> · ${my.cash} ¢ · Level ${my.level} · XP ${my.xp} · Feld ${my.pos}`;
    $('v3').classList.toggle('hide', !want3d);
    $('board').classList.toggle('hide', want3d && !!view3d);
    $('viewtoggle').textContent = want3d ? '2D' : '3D';
    if (want3d) { if (!view3d) load3d(); else view3d.render(s); }
    renderBoard(s); panel(s);
    const conn = {}; s.members.forEach(m => { if (m.playerId) conn[m.playerId] = m.connected; });
    $('players').innerHTML = g.order.map(pid => { const p = g.players[pid]; return `<div style="border-color:${colorOf(p.avatarId)}"><i class="dot ${conn[pid] ? 'on' : ''}"></i>${esc(p.name)}${pid === g.current ? ' ▶' : ''}<br>${p.cash} ¢ · Lv ${p.level}</div>`; }).join('');
    if (g.revision !== lastLogRev) { lastLogRev = g.revision; $('log').innerHTML = g.log.slice().reverse().map(e => `<li>${esc(e.text)}</li>`).join(''); }
  }
  function render(s) {
    if (!s) return;
    if (!s._recv) s._recv = Date.now();
    if (s.status === 'lobby') renderLobby(s); else renderGame(s);
  }
  net.on(s => { if (s) { s._recv = Date.now(); render(s); } });
  setInterval(() => { const s = net.snap; if (s && s.status === 'playing') $('clock').textContent = deadlineText(s); }, 250);

  // ---------- Wiedereinstieg ----------
  const saved = net.resume();
  if (saved && (!q.get('code') || q.get('code').toUpperCase() === saved.code)) {
    notice('Verbinde mit Lobby ' + saved.code + ' …');
    net.refresh(true).then(() => { notice(''); net.startPolling(1800); }).catch(e => { if (e.code === 'room_not_found' || e.code === 'no_access') { net.leave(); notice('Alte Lobby nicht mehr verfügbar.'); } else { notice('Keine Verbindung. Versuche es gleich nochmal.'); net.startPolling(1800); } });
  } else show('entry');
})();
