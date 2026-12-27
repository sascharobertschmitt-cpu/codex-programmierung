/* Teststand. ?players=2|3|4|8  ?tier=low|mid|high  ?t=Sekunden (Standbild)  ?motion=0  ?ui=0 (Testleiste aus)  ?lib=URL-Basis für Babylon */
(async () => {
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), lib = q.get('lib'), n = [2, 3, 4, 8].includes(+q.get('players')) ? +q.get('players') : 4;
  const babylon = lib && lib.startsWith('/') ? [lib + 'babylonjs/babylon.js', lib + 'babylonjs-loaders/babylonjs.loaders.min.js'] : ['https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/babylon.js', 'https://cdn.jsdelivr.net/npm/babylonjs-loaders@7.54.3/babylonjs.loaders.min.js'];
  const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Laden fehlgeschlagen: ' + src)); document.head.appendChild(s); });
  try {
    for (const s of babylon.concat(['../js/characters.js'], ['data', 'timeline', 'geo', 'materials', 'stage', 'characters', 'crowd', 'fx', 'led', 'ui'].map(x => 'js/vc-' + x + '.js'), ['js/victory-ceremony.js'])) await load(s);
    const fx = await (await fetch(`fixtures/game-${n}.json`)).json(), data = VCData.build(fx.game, fx.record, { avatar: id => TakeoverCharacters.avatar(id) });
    const mobile = /iPhone|Android|Mobile/i.test(navigator.userAgent), c = await VictoryCeremony.create({ host: $('stage'), data, tier: q.get('tier') || (mobile ? 'mid' : 'high'), reducedMotion: q.get('motion') === '0' || matchMedia('(prefers-reduced-motion:reduce)').matches, capture: q.has('capture'), onNext: () => { c.seek(0); c.play(); }, onCue: (k, t) => { (window.cues = window.cues || []).push([k, +t.toFixed(2)]); } });
    window.ceremony = c; $('err').remove();
    if (q.get('ui') !== '0') { const b = document.createElement('div'); b.id = 'test'; b.innerHTML = `Teststand · Testfiguren, keine finale Charakterqualität ${[2, 4, 8].map(k => `<a href="?players=${k}&tier=${c.tier}">${k} Spieler</a>`).join('')}`; document.body.appendChild(b); }
    if (q.has('t')) c.seek(+q.get('t')); else c.play(); window.ready = true;
  } catch (e) { console.error(e); const x = $('err'); if (x) x.textContent = 'Siegerzeremonie konnte nicht starten: ' + e.message; window.failed = e.stack; }
})();
