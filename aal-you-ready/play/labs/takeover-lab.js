/* AFTERHOURS – lokales Testlabor (Hot-Seat). Keine Netzwerkzugriffe, kein Backend. */
(function () {
  'use strict';
  const G = TakeoverGame, Board = TakeoverBoard, Eco = TakeoverEconomy, Chars = TakeoverCharacters, Mini = TakeoverMinigame, Bots = TakeoverBots, Rng = TakeoverRng;
  const KEY = 'afterhours-lab-v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let state = null;                 // Spielzustand (Reducer)
  let auto = {};                    // playerId -> true (Bot)
  let autoAll = false;
  let seq = 0;
  let mg = null;                    // laufendes Minispiel (UI-Sitzung)
  let shownDuel = null;             // zuletzt angezeigte Duell-Revision
  let timer = null;
  let lastDice = null;

  // ---------- synthetische Porträts ----------
  function portrait(a) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a.color}"/><stop offset="1" stop-color="#1b0f33"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="44" font-size="34" text-anchor="middle" font-family="sans-serif" font-weight="800" fill="#fff">${a.name[0]}</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }
  const av = p => Chars.avatar(p.avatarId);

  // ---------- Speicher ----------
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ state: G.serialize(state), auto })); } catch (e) { /* voll/gesperrt */ }
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!raw) return null;
      return { state: G.deserialize(raw.state), auto: raw.auto || {} };
    } catch (e) { return null; }
  }

  // ---------- Setup ----------
  function buildSetup() {
    const sel = $('selCount');
    for (let n = G.MIN_PLAYERS; n <= G.MAX_PLAYERS; n++) sel.add(new Option(n + ' Spieler', n));
    sel.value = '4';
    $('inSeed').value = String(Date.now() % 100000);
    sel.onchange = renderPlayerRows;
    renderPlayerRows();
    const saved = load();
    if (saved) {
      $('resumeBox').classList.remove('hidden');
      $('resumeInfo').textContent = `Runde ${Math.min(saved.state.round, saved.state.rounds)}/${saved.state.rounds}, ${saved.state.order.length} Spieler`;
      $('btnResume').onclick = () => { state = saved.state; auto = saved.auto; enterGame(); };
    }
    $('btnStart').onclick = startNew;
  }
  function renderPlayerRows() {
    const n = +$('selCount').value, box = $('plist');
    const prev = Array.from(box.querySelectorAll('.prow')).map(r => ({ name: r.querySelector('input[type=text]').value, av: r.querySelector('select').value, auto: r.querySelector('input[type=checkbox]').checked }));
    box.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const p = prev[i] || {};
      const a = Chars.avatar(p.av) || Chars.AVATARS[i];
      const row = document.createElement('div'); row.className = 'prow';
      row.innerHTML = `<img alt="" src="${portrait(a)}"><input type="text" maxlength="24" aria-label="Name Spieler ${i + 1}" value="${esc(p.name || 'Spieler ' + (i + 1))}">
        <select aria-label="Avatar Spieler ${i + 1}">${Chars.AVATARS.map(x => `<option value="${x.id}"${x.id === a.id ? ' selected' : ''}>${esc(x.name)} – ${esc(x.tagline)}</option>`).join('')}</select>
        <label class="chk"><input type="checkbox"${p.auto ? ' checked' : ''}> Auto</label>`;
      row.querySelector('select').onchange = e => { row.querySelector('img').src = portrait(Chars.avatar(e.target.value)); };
      box.appendChild(row);
    }
  }
  function startNew() {
    const rows = Array.from($('plist').querySelectorAll('.prow'));
    const avs = rows.map(r => r.querySelector('select').value);
    if (new Set(avs).size !== avs.length) { alert('Jeder Avatar darf nur einmal vergeben werden.'); return; }
    newGame({
      seed: $('inSeed').value || 'seed', preset: $('selPreset').value,
      players: rows.map((r, i) => ({ name: r.querySelector('input[type=text]').value.trim() || 'Spieler ' + (i + 1), avatarId: avs[i], auto: r.querySelector('input[type=checkbox]').checked })),
    });
  }
  function newGame(opts) {
    state = G.createGame({ seed: opts.seed, players: opts.players, preset: opts.preset, rounds: opts.rounds });
    auto = {}; autoAll = false; shownDuel = null; lastDice = null;
    Object.keys(state.players).forEach((pid, i) => { if (opts.players[i].auto) auto[pid] = true; });
    save(); enterGame();
  }
  function enterGame() {
    $('setup').classList.add('hidden'); $('game').classList.remove('hidden');
    shownDuel = lastDuelRev();
    render(); schedule();
  }

  // ---------- Aktionen ----------
  function dispatch(a) {
    const act = Object.assign({ id: 'ui' + (++seq) + '-' + Math.random().toString(36).slice(2, 8) }, a);
    const r = G.apply(state, act);
    if (!r.ok) { announce('Nicht erlaubt: ' + r.error); return r; }
    state = r.state;
    r.events.forEach(e => { if (e.type === 'moved') lastDice = e.dice; });
    save(); render(); schedule();
    if (r.events.length) announce(r.events.map(e => e.text).join('. '));
    return r;
  }
  function announce(t) { $('live').textContent = t; }
  const cur = () => G.currentId(state);
  const isBot = pid => autoAll || !!auto[pid];

  // ---------- Bots ----------
  function schedule() {
    clearTimeout(timer);
    if (!state || state.phase === 'finished' || mg) return;
    const need = botTurn();
    if (need) timer = setTimeout(need, autoAll ? 120 : 650);
  }
  function botTurn() {
    const s = state;
    // Charakterpunkte aller Bots zuerst
    for (const pid of s.order) if (isBot(pid) && s.players[pid].points > 0 && !(s.phase === 'battle' && (pid === s.pending.a || pid === s.pending.b))) {
      const a = Bots.nextAction(s, pid, Bots.POLICIES.balanced, botRng(), 300);
      if (a && a.type === 'allocate') return () => dispatch(Object.assign({ playerId: pid }, a));
    }
    if (s.phase === 'battle') {
      for (const pid of Object.keys(s.pending.choices)) if (isBot(pid) && s.pending.choices[pid] === null)
        return () => dispatch({ type: 'battle_choose', playerId: pid, useMagic: s.players[pid].charges > 0 });
      return null;
    }
    const pid = cur();
    if (!isBot(pid)) return null;
    if (s.phase === 'minigame') return () => startMinigame();
    const a = Bots.nextAction(s, pid, Bots.POLICIES.balanced, botRng(), 300);
    return a ? () => dispatch(Object.assign({ playerId: pid }, a)) : null;
  }
  let _br = null;
  function botRng() { if (!_br) _br = Rng.fromSeed('lab-bots|' + Date.now()); return _br; }

  // ---------- Darstellung ----------
  function cellPos(i) {
    if (i === 0) return [10, 10];
    if (i <= 10) return [10, 10 - i];
    if (i <= 20) return [20 - i, 0];
    if (i <= 30) return [0, i - 20];
    return [i - 30, 10];
  }
  const ICON = { start: '★', minigame: '⚡', battle: '⚔', event: '✉', rest: '☾' };
  const TIER_ICON = ['▪', '🍸', '🪩'];

  function render() {
    renderBoard(); renderPlayers(); renderCenter();
    $('roundInfo').textContent = state.phase === 'finished' ? 'Spiel beendet' : `Runde ${state.round} / ${state.rounds}`;
    $('revInfo').textContent = `Rev ${state.revision} · Seed ${state.seed}`;
    maybeShowDuel();
    if (state.phase === 'minigame' && !mg && !isBot(cur())) startMinigame();
    if (state.phase === 'finished') showFinish();
  }
  function renderBoard() {
    const b = $('board'); b.innerHTML = '';
    const curPos = state.players[cur()].pos;
    Board.FIELDS.forEach(f => {
      const [r, c] = cellPos(f.index);
      const el = document.createElement('button');
      el.className = 'cell t-' + f.type + (f.index === curPos && state.phase !== 'finished' ? ' cur' : '');
      el.style.gridRow = r + 1; el.style.gridColumn = c + 1;
      let inner = '', label = f.name;
      if (f.type === 'site') {
        const st = state.sites[f.id], d = Board.district(f.district);
        inner += `<span class="bar" style="background:${d.color}"></span>`;
        label += ', Preis ' + f.price + (st.owner ? ', Besitzer ' + state.players[st.owner].name + ', ' + Eco.TIER_NAMES[st.tier] : ', frei');
        inner += `<span class="nm">${esc(f.name)}</span><span class="meta">${st.owner ? Eco.visitFee(state.config, f.id, st.tier) + ' ¢' : f.price + ' ¢'}</span>`;
        if (st.owner) inner += `<span class="own" style="color:${av(state.players[st.owner]).color}" aria-hidden="true">${TIER_ICON[st.tier]}</span>`;
      } else inner += `<span class="nm">${ICON[f.type]} ${esc(f.name)}</span>`;
      const here = Object.values(state.players).filter(p => p.pos === f.index);
      if (here.length) inner += `<span class="tokens">${here.map(p => `<i class="tok" style="background:${av(p).color}" title="${esc(p.name)}"></i>`).join('')}</span>`;
      el.innerHTML = inner; el.setAttribute('aria-label', label); el.title = label;
      el.onclick = () => { $('log').firstChild; showInfo(label); };
      b.appendChild(el);
    });
  }
  function showInfo(t) { announce(t); const i = $('infoLine'); if (i) i.textContent = t; }

  function renderCenter() {
    const c = $('center'), s = state;
    const pid = cur(), p = s.players[pid];
    let h = `<div class="logo" style="font-size:clamp(15px,3.2vw,26px)">AFTERHOURS</div><div class="claim" style="font-size:clamp(8px,1.5vw,11px)">OWN THE NIGHT.</div>`;
    if (s.phase === 'finished') {
      h += `<h2>Spielende</h2><p>${esc(s.players[s.result.winnerId].name)} gewinnt!</p>`;
    } else {
      h += `<h2>${esc(p.name)} ist dran ${isBot(pid) ? '(Auto)' : ''}</h2><div class="info" id="phaseInfo">${phaseText()}</div>`;
      if (lastDice) h += `<div class="dice" aria-label="Würfel">${lastDice.map(d => `<div class="die">${d}</div>`).join('')}</div>`;
      h += `<div class="acts" id="acts"></div>`;
    }
    h += `<div class="info" id="infoLine"></div><div id="log" role="log">${s.log.slice(-25).reverse().map(e => `<div>${esc(e.text)}</div>`).join('')}</div>`;
    c.innerHTML = h;
    if (s.phase !== 'finished') renderActions($('acts'));
  }
  function phaseText() {
    const s = state;
    if (s.phase === 'buy') return `Grundstück ${esc(Board.field(s.pending.siteId).name)} für ${s.pending.price} ¢ kaufen?`;
    return ({
      roll: 'Würfeln, um zu ziehen.', manage: 'Optional ausbauen, dann Zug beenden.', minigame: 'Minispiel läuft …',
      battle_pick: 'Gegner für ein Duell wählen oder verzichten.', battle: 'Magie einsetzen? Beide wählen.',
    })[s.phase] || '';
  }
  function renderActions(box) {
    const s = state, pid = cur();
    const btn = (label, cls, fn, disabled) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.disabled = !!disabled; b.onclick = fn; box.appendChild(b); return b; };
    const mine = !isBot(pid);
    const legal = G.legalActions(s, pid).filter(a => a.type !== 'allocate');
    if (s.phase === 'battle') {
      Object.keys(s.pending.choices).forEach(id => {
        if (s.pending.choices[id] !== null) return;
        const pl = s.players[id], bot = isBot(id);
        const leg = G.legalActions(s, id).filter(a => a.type === 'battle_choose');
        leg.forEach(a => btn(`${pl.name}: ${a.useMagic ? 'Magie einsetzen (' + pl.charges + ' Ladungen)' : 'ohne Magie'}`, a.useMagic ? 'primary' : '', () => dispatch({ type: 'battle_choose', playerId: id, useMagic: a.useMagic }), bot));
      });
      return;
    }
    if (s.phase === 'minigame') { btn('Minispiel starten', 'primary', startMinigame, !mine); return; }
    legal.forEach(a => {
      if (a.type === 'roll') btn('Würfeln', 'primary', () => dispatch({ type: 'roll', playerId: pid }), !mine);
      else if (a.type === 'buy') btn(`Kaufen (${s.pending.price} ¢)`, 'primary', () => dispatch({ type: 'buy', playerId: pid }), !mine);
      else if (a.type === 'decline') btn('Verzichten', '', () => dispatch({ type: 'decline', playerId: pid }), !mine);
      else if (a.type === 'upgrade') {
        const st = s.sites[a.siteId];
        btn(`${Board.field(a.siteId).name} → ${Eco.TIER_NAMES[st.tier + 1]} (${Eco.upgradeCost(s.config, a.siteId, st.tier)} ¢)`, '', () => dispatch({ type: 'upgrade', playerId: pid, siteId: a.siteId }), !mine);
      } else if (a.type === 'end_turn') btn('Zug beenden', 'primary', () => dispatch({ type: 'end_turn', playerId: pid }), !mine);
      else if (a.type === 'battle_challenge') btn(`Duell gegen ${s.players[a.opponentId].name}`, 'primary', () => dispatch({ type: 'battle_challenge', playerId: pid, opponentId: a.opponentId }), !mine);
      else if (a.type === 'battle_skip') btn('Duell auslassen', '', () => dispatch({ type: 'battle_skip', playerId: pid }), !mine);
    });
  }

  function renderPlayers() {
    const box = $('players'), open = new Set(Array.from(box.querySelectorAll('details[open]')).map(d => d.dataset.pid));
    box.innerHTML = '';
    const rank = {}; G.standings(state).forEach(r => { rank[r.playerId] = r; });
    Object.keys(state.players).forEach(pid => {
      const p = state.players[pid], a = av(p), lvlMin = Chars.LEVELS.xpThresholds[p.level - 1], lvlNext = Chars.LEVELS.xpThresholds[p.level];
      const pctx = lvlNext ? Math.round((p.xp - lvlMin) / (lvlNext - lvlMin) * 100) : 100;
      const d = document.createElement('details'); d.className = 'pl' + (pid === cur() && state.phase !== 'finished' ? ' cur' : ''); d.dataset.pid = pid;
      if (open.has(pid) || p.points > 0) d.open = true;
      const owned = Board.SITE_IDS.filter(id => state.sites[id].owner === pid);
      const stats = Chars.CATEGORIES.map(c => {
        const base = a.stats[c], up = p.upgrades[c];
        const canUp = p.points > 0 && up < Chars.LEVELS.perStatCap && !(state.phase === 'battle' && (pid === state.pending.a || pid === state.pending.b));
        return `<div class="stat"><span>${Chars.CATEGORY_LABELS[c]}</span><span class="b"><i style="width:${base + up}%"></i></span><span class="num">${base}${up ? ' +' + up : ''}</span>${p.points > 0 ? `<button data-alloc="${c}" ${canUp ? '' : 'disabled'} aria-label="${Chars.CATEGORY_LABELS[c]} erhöhen (${p.name})">+</button>` : '<span></span>'}</div>`;
      }).join('');
      d.innerHTML = `<summary><img alt="" src="${portrait(a)}"><span><strong>${esc(p.name)}</strong> <span class="info">${esc(a.name)} · Lv ${p.level}${isBot(pid) ? ' · Auto' : ''}</span><div class="xpbar"><i style="width:${pctx}%"></i></div></span><span class="num">${p.cash} ¢<div class="info">Wert ${rank[pid].netWorth}</div></span></summary>
        <div class="info" style="margin:6px 0">XP ${p.xp}${lvlNext ? ' / ' + lvlNext : ' (max)'} · Grundstücke: ${owned.length ? owned.map(id => Board.field(id).name + ' ' + TIER_ICON[state.sites[id].tier]).join(', ') : 'keine'}</div>
        ${p.points > 0 ? `<div class="info" style="color:var(--gold)">${p.points} Punkte zu verteilen (max. +${Chars.LEVELS.perStatCap} je Wert)</div>` : ''}
        ${stats}
        <div class="fx">✦ ${esc(Chars.describeEffect(a.magic))} · Ladungen: ${p.charges}</div>
        <div class="fx">▾ ${esc(Chars.describeEffect(a.deficit))}</div>`;
      d.querySelectorAll('[data-alloc]').forEach(b => { b.onclick = e => { e.preventDefault(); dispatch({ type: 'allocate', playerId: pid, stat: b.dataset.alloc }); }; });
      box.appendChild(d);
    });
  }

  // ---------- Overlay ----------
  function overlay(html) { const o = $('overlay'); $('overlayBox').innerHTML = html; o.classList.remove('hidden'); const f = $('overlayBox').querySelector('button'); if (f) f.focus(); }
  function closeOverlay() { $('overlay').classList.add('hidden'); $('overlayBox').innerHTML = ''; }

  // ---------- Duell-Anzeige ----------
  function lastDuelRev() { const e = state.log.slice().reverse().find(x => x.type === 'duel_done'); return e ? e.rev : 0; }
  function maybeShowDuel() {
    const e = state.log.slice().reverse().find(x => x.type === 'duel_done');
    if (!e || e.rev === shownDuel || mg) return;
    shownDuel = e.rev;
    if (autoAll) return;
    const r = e.result, A = state.players[e.a], B = state.players[e.b];
    const rounds = r.rounds.map(x => `<div class="rnd"><strong>${Chars.CATEGORY_LABELS[x.cat]}</strong>: ${esc(A.name)} ${x.score[0]} (Würfel ${x.dice[0]}) – ${esc(B.name)} ${x.score[1]} (Würfel ${x.dice[1]}) → ${x.result === 'a' ? esc(A.name) : x.result === 'b' ? esc(B.name) : 'Unentschieden'}${x.notes.map(n => ` <em>[${esc(state.players[n.side === 0 ? e.a : e.b].name)}: ${Chars.MAGIC_KINDS[n.kind].label}]</em>`).join('')}${x.tieRerolled ? ' (Wiederwurf)' : ''}</div>`).join('');
    overlay(`<h2>Duell: ${esc(A.name)} gegen ${esc(B.name)}</h2>${rounds}<p><strong>${esc(e.text)}</strong></p><button class="primary" id="ovOk">Weiter</button>`);
    $('ovOk').onclick = () => { closeOverlay(); schedule(); };
  }
  function showFinish() {
    if ($('overlay').dataset.fin === String(state.revision)) return;
    $('overlay').dataset.fin = String(state.revision);
    const t = state.result.table;
    overlay(`<h2>Spielende – ${esc(state.players[state.result.winnerId].name)} gewinnt</h2>
      ${t.map(r => `<div class="rnd">#${r.rank} <strong>${esc(state.players[r.playerId].name)}</strong> – Vermögen ${r.netWorth} ¢ (Bar ${r.cash} ¢) · Level ${r.level} · XP ${r.xp}</div>`).join('')}
      ${state.result.tieBreak ? `<p class="info">Gleichstand entschieden nach: ${state.result.tieBreak}</p>` : ''}
      <div class="row"><button class="primary" id="ovNew">Neues Spiel</button><button id="ovClose">Spielstand ansehen</button></div>`);
    $('ovNew').onclick = resetGame; $('ovClose').onclick = closeOverlay;
  }

  // ---------- Minispiel (Reaktionsrunde) ----------
  function startMinigame() {
    if (mg || state.phase !== 'minigame') return;
    clearTimeout(timer);
    const pend = state.pending;
    const sess = Mini.createSession({ matchId: pend.matchId, gameId: pend.gameId, participants: pend.participants, seed: state.seed, timeLimitMs: 300000 });
    sess.start(performance.now());
    mg = { sess, queue: pend.participants.slice(), delays: sess.game.snapshot().goDelays, handle: null };
    nextPlayer();
  }
  function endMinigame() {
    if (!mg) return;
    clearTimeout(mg.handle); document.removeEventListener('keydown', mg.key || (() => {}));
    mg.sess.dispose(); mg = null; closeOverlay();
  }
  function nextPlayer() {
    if (!mg) return;
    if (mg.sess.status !== 'running') return finishMinigame();
    const pid = mg.queue.shift();
    if (!pid) { mg.sess.tick(performance.now() + 1e9); return finishMinigame(); }
    if (isBot(pid)) {
      const ms = Math.max(130, Math.round(300 + (Math.random() + Math.random() + Math.random() - 1.5) * 120));
      mg.sess.submit(pid, { reactionMs: ms }, performance.now());
      return nextPlayer();
    }
    const p = state.players[pid];
    overlay(`<h2>Reaktionsrunde</h2><p><strong>${esc(p.name)}</strong> ist dran. Sobald das Feld grün wird: so schnell wie möglich tippen (oder Leertaste). Zu früh = 0 Punkte.</p>
      <div class="row"><button class="primary" id="mgReady">Bereit</button><button class="ghost" id="mgCancel">Minispiel abbrechen</button></div>`);
    $('mgCancel').onclick = cancelMinigame;
    $('mgReady').onclick = () => arena(pid);
  }
  function arena(pid) {
    const p = state.players[pid];
    overlay(`<h2>${esc(p.name)}</h2><button class="arena wait" id="arena" aria-live="assertive">Warten …</button><div class="info">Nicht zu früh tippen!</div>`);
    const a = $('arena'); let go = null, done = false;
    const finish = input => {
      if (done) return; done = true;
      clearTimeout(mg.handle); document.removeEventListener('keydown', mg.key);
      const res = mg.sess.submit(pid, input, performance.now());
      const score = res.ok ? res.score : 0;
      overlay(`<h2>${esc(p.name)}</h2><p>${input.falseStart ? 'Fehlstart!' : Math.round(input.reactionMs) + ' ms'} → <strong>${score} Punkte</strong></p><button class="primary" id="mgNext">Weiter</button> <button class="ghost" id="mgCancel2">Minispiel abbrechen</button>`);
      $('mgNext').onclick = nextPlayer; $('mgCancel2').onclick = cancelMinigame;
    };
    const press = () => { if (go === null) finish({ falseStart: true }); else finish({ reactionMs: performance.now() - go }); };
    a.onpointerdown = e => { e.preventDefault(); press(); };
    mg.key = e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); press(); } };
    document.addEventListener('keydown', mg.key);
    a.focus();
    mg.handle = setTimeout(() => { go = performance.now(); a.className = 'arena go'; a.textContent = 'JETZT!'; }, mg.delays[pid]);
  }
  function cancelMinigame() {
    const m = mg.sess; m.cancel();
    finishMinigame();
  }
  function finishMinigame() {
    const sess = mg.sess;
    if (sess.status === 'running') sess.cancel();
    const act = sess.toAction('ui-mg' + (++seq) + '-' + Math.random().toString(36).slice(2, 8), cur());
    endMinigame();
    dispatch(act);
  }

  // ---------- Steuerung ----------
  function resetGame() {
    if (state && state.phase !== 'finished' && !confirm('Laufendes Spiel verwerfen und neu beginnen?')) return;
    clearTimeout(timer); if (mg) endMinigame(); closeOverlay();
    try { localStorage.removeItem(KEY); } catch (e) { /* egal */ }
    state = null; $('game').classList.add('hidden'); $('setup').classList.remove('hidden');
    $('resumeBox').classList.add('hidden'); $('overlay').dataset.fin = '';
  }
  $('btnReset').onclick = resetGame;
  $('btnTimeout').onclick = () => { if (mg) cancelMinigame(); else dispatch({ type: 'timeout', playerId: 'system' }); };
  $('btnAuto').onclick = () => { autoAll = !autoAll; $('btnAuto').textContent = autoAll ? 'Auto stoppen' : 'Auto-Spiel'; if (autoAll && mg) cancelMinigame(); render(); schedule(); };

  buildSetup();

  // Prüf-Schnittstelle für Browser-Tests (nur lokal, keine Netzwerkfunktion)
  window.AfterhoursLab = {
    version: 'batch-a',
    getState: () => state,
    dispatch: a => dispatch(a),
    newGame,
    setAutoAll(v) { autoAll = !!v; $('btnAuto').textContent = autoAll ? 'Auto stoppen' : 'Auto-Spiel'; if (autoAll && mg) cancelMinigame(); render(); schedule(); },
  };
}());
