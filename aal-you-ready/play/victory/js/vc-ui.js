/* AFTERHOURS Siegerzeremonie — TV-Oberfläche (DOM). Zeigt nur Werte aus dem ViewModel; auch sie ist eine Funktion von t. */
(function (G) {
  'use strict';
  const T = G.VCTimeline, money = G.VCData.money, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const TIE = { cash: 'Gleichstand beim Vermögen, mehr Bargeld entscheidet', xp: 'Gleichstand, mehr XP entscheiden', seat: 'Gleichstand, der spätere Sitzplatz entscheidet' };
  function create(host, vm, tl, act) {
    const root = el('div', 'vc-ui'); root.dataset.n = vm.players.length; host.appendChild(root);
    const tag = p => `<i class="vc-sym" style="--pc:${esc(p.color)}" aria-hidden="true">${p.symbol}</i>`;
    // 1 Übergang: Stahllamellen
    const slats = el('div', 'vc-slats'); for (let i = 0; i < 7; i++) slats.appendChild(el('span')); const title = el('div', 'vc-open', '<b>Siegerehrung</b><small>Die Nacht ist gelaufen</small>'); root.append(slats, title);
    // 2 Bauchbinde
    const low = el('div', 'vc-low'), lowR = el('div', 'vc-low-rank'), lowN = el('div', 'vc-low-name'), lowV = el('div', 'vc-low-val'); const lowB = el('div', 'vc-low-body'); lowB.append(lowN, lowV); low.append(lowR, lowB); root.appendChild(low);
    // 3 Siegertitel
    const w = vm.players[0], hero = el('div', 'vc-hero', `<small>Sieg der Nacht</small><b>${esc(w.name)}</b><span>${tag(w)}<em></em></span>${vm.tieBreak ? `<p>${esc(TIE[vm.tieBreak] || '')}</p>` : ''}`); root.appendChild(hero); const heroV = hero.querySelector('em'), heroB = hero.querySelector('b'); if (w.name.length > 11) heroB.style.fontSize = `calc(var(--u) * ${Math.max(6.4, 13 * 11 / w.name.length)})`;
    // 4 Bestenliste
    const board = el('section', 'vc-board'); board.setAttribute('aria-label', 'Ergebnis'); const head = el('header', '', '<h2>Vermögensverlauf</h2><div class="vc-round"></div><div class="vc-legend"><i class="p"></i>Grundstücke<i class="c"></i>Bargeld</div>'); const cols = el('div', 'vc-cols', `<span></span><span>Name</span><span>Vermögen</span><span></span><span class="n">Grundst.</span><span class="n">Bargeld</span><span class="n mg">Minispiele</span>`), list = el('div', 'vc-rows'); board.append(head, cols, list); root.appendChild(board);
    const h2 = head.querySelector('h2'), round = head.querySelector('.vc-round'), max = Math.max(1, ...vm.frames.flatMap(f => f.rows.map(r => r.netWorth))), rows = {};
    vm.players.forEach(p => { const r = el('div', 'vc-row' + (p.rank === 1 ? ' win' : ''), `<span class="rk"></span><span class="nm">${tag(p)}<u${p.name.length > 12 ? ` style="font-size:${Math.max(.68, 12 / p.name.length)}em"` : ''}>${esc(p.name)}</u></span><span class="tot"></span><span class="bar"><i class="p"></i><i class="c"></i></span><span class="n pr"></span><span class="n ca"></span><span class="n mg">${p.minigameWins === null ? '–' : p.minigameWins + (p.minigameWins === 1 ? ' Sieg' : ' Siege')}</span>`); r.title = `${p.name}: ${money(p.netWorth)}, Grundstücke ${money(p.property)}, Bargeld ${money(p.cash)}`; list.appendChild(r); rows[p.id] = { r, rk: r.querySelector('.rk'), tot: r.querySelector('.tot'), p: r.querySelector('.bar .p'), c: r.querySelector('.bar .c'), pr: r.querySelector('.pr'), ca: r.querySelector('.ca') }; });
    // 5 Endscreen
    const end = el('section', 'vc-end'); end.setAttribute('aria-label', 'Auszeichnungen'); const by = {}; vm.players.forEach(p => { by[p.id] = p; });
    end.innerHTML = `<div class="vc-end-top"><small>Sieg der Nacht</small><b>${esc(w.name)}</b><span>${money(w.netWorth)} Vermögen · ${w.sites} ${w.sites === 1 ? 'Grundstück' : 'Grundstücke'} · ${w.clubs} ${w.clubs === 1 ? 'Club' : 'Clubs'}</span></div>` +
      (vm.awards.length ? `<ul class="vc-awards">${vm.awards.map(a => `<li><small>${esc(a.title)}</small><b>${a.playerIds.map(i => tag(by[i]) + `<u>${esc(by[i].name)}</u>`).join(' ')}</b><span>${esc(a.text)}</span></li>`).join('')}</ul>` : '') +
      `<ol class="vc-mini">${vm.players.map(p => `<li>${tag(p)}<u>${p.rank}. ${esc(p.name)}</u><span>${money(p.netWorth)}</span></li>`).join('')}</ol>`;
    const btns = el('div', 'vc-btns'), next = el('button', 'vc-next', 'Nächste Partie'), again = el('button', 'vc-sec', 'Endstand ansehen'), exit = el('button', 'vc-sec', 'Zur Lobby'); [next, again, exit].forEach(b => { b.type = 'button'; }); next.onclick = act.next; again.onclick = act.results; exit.onclick = act.exit; btns.append(next, again); if (act.hasExit) btns.append(exit); end.appendChild(btns); root.appendChild(end);
    const skip = el('button', 'vc-skip', 'Überspringen'); skip.type = 'button'; skip.onclick = act.skip; root.appendChild(skip);
    const live = el('div', 'vc-live'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); root.appendChild(live);
    const show = (e, k, y) => { const v = k > .003; e.style.visibility = v ? 'visible' : 'hidden'; e.style.opacity = k; e.inert = k < .6; if (y !== undefined) e.style.transform = `translate3d(0,${((1 - k) * y).toFixed(2)}px,0)`; };
    let lastLow = 0, said = '', focused = false;
    function rankAt(fr, id) { return fr.rows.findIndex(r => r.id === id); }
    function update(t, still) {
      // Lamellen
      const sl = slats.children, gone = t > tl.open + 1.1; slats.style.display = gone ? 'none' : ''; if (!gone) for (let i = 0; i < 7; i++) sl[i].style.transform = `scaleY(${1.01 - T.span(t, tl.open + Math.abs(3 - i) * .07, .65)})`;
      title.style.visibility = t < tl.open + .4 ? 'visible' : 'hidden'; title.style.opacity = T.span(t, .12, .3) * (1 - T.span(t, tl.open - .1, .35));
      // Bauchbinde
      let cur = 0; for (let r = vm.players.length; r >= 2; r--) if (t >= tl.reveals[r].at + .12 && t < tl.reveals[r].at + tl.reveals[r].dur) cur = r;
      if (cur) { const p = vm.players[cur - 1], v = tl.reveals[cur], q = t - v.at - .12; if (lastLow !== cur) { lowR.textContent = cur; lowN.innerHTML = tag(p) + `<u>${esc(p.name)}</u>`; lastLow = cur; } lowV.textContent = money(p.netWorth * T.span(q, .05, Math.min(.7, v.dur * .5), T.ease.out)); const k = T.span(q, 0, .22, T.ease.out) * (1 - T.span(t, v.at + v.dur - .16, .15)); show(low, k); lowB.style.clipPath = `inset(0 ${(1 - T.span(q, .04, .3, T.ease.out)) * 100}% 0 0)`; } else show(low, 0);
      // Sieger
      const h0 = tl.winner + .3, hk = T.span(t, h0, .3, T.ease.out) * (1 - T.span(t, tl.results - .5, .4)) * (1 - T.span(t, tl.crowd - .15, .15)); show(hero, hk); heroB.style.letterSpacing = (.06 * (1 - T.span(t, h0, .9, T.ease.out))) + 'em'; heroV.textContent = money(w.netWorth * T.span(t, h0 + .2, .9, T.ease.out)) + ' Vermögen';
      // Bestenliste
      const bk = T.span(t, tl.results + .1, .5, T.ease.out) * (1 - T.span(t, tl.end - .25, .4)); show(board, bk, 24);
      if (bk > .003) {
        const F = vm.frames, k = T.span(t, tl.race, tl.raceDur, T.ease.inOutSine), x = k * (F.length - 1), a = Math.min(F.length - 1, Math.floor(x)), b = Math.min(F.length - 1, a + 1), f = x - a, done = k >= 1, sm = T.span(f, .3, .4); const only = F.length === 1;
        round.textContent = done ? 'Nach Runde ' + vm.rounds : F[Math.round(x)].round < 1 ? 'Start' : 'Runde ' + F[Math.round(x)].round + ' von ' + vm.rounds; board.classList.toggle('done', done || only); const hd = done || only ? 'Endstand' : 'Vermögensverlauf'; if (h2.textContent !== hd) h2.textContent = hd;
        vm.players.forEach(p => { const A = F[a].rows[rankAt(F[a], p.id)], C = F[b].rows[rankAt(F[b], p.id)], R = rows[p.id], g = only ? k : 1, nw = T.lerp(A.netWorth, C.netWorth, f) * g, ca = T.lerp(A.cash, C.cash, f) * g, pos = T.lerp(rankAt(F[a], p.id), rankAt(F[b], p.id), sm);
          R.r.style.transform = `translate3d(0,${(pos * 100).toFixed(2)}%,0)`; R.r.style.zIndex = 20 - Math.round(pos); R.rk.textContent = (f < .5 ? A : C).rank; const n = done ? p.netWorth : nw, c = done ? p.cash : ca, o = n - c; R.tot.textContent = money(n); R.pr.textContent = money(o); R.ca.textContent = money(c); R.p.style.width = o / max * 100 + '%'; R.c.style.width = c / max * 100 + '%'; });
      }
      // Endscreen
      const ek = T.span(t, tl.end + .2, .7, T.ease.out); show(end, ek, 20); show(skip, t < tl.end ? T.span(t, 1.6, .4) * .92 : 0);
      if (ek > .9 && !focused && !still) { focused = true; next.focus({ preventScroll: true }); } if (t < tl.end) focused = false;
      const say = cur ? `Platz ${cur}: ${vm.players[cur - 1].name}, ${money(vm.players[cur - 1].netWorth)}` : t >= h0 && t < tl.results ? `Sieg: ${w.name}, ${money(w.netWorth)}` : said; if (say !== said) { said = say; live.textContent = say; }
    }
    return { root, update, dispose: () => root.remove() };
  }
  G.VCUi = { create };
})(typeof self !== 'undefined' ? self : this);
