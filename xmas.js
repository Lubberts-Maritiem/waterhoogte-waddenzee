// Tijdelijk kerstthema voor de eenvoudige weergave.
// Staat vanzelf aan van 1 december t/m 6 januari (Nederlandse tijd) en daarna weer uit.
// Testen of forceren: ?xmas=1 (aan) of ?xmas=0 (uit).
// Weghalen: dit bestand en de <script src="/xmas.js"> in index.html verwijderen.
(() => {
  const force = new URLSearchParams(location.search).get('xmas');
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date());
  const m = +p.find(x => x.type === 'month').value, d = +p.find(x => x.type === 'day').value;
  const season = m === 12 || (m === 1 && d <= 6);
  if (force === '0' || (!season && force !== '1')) return;

  const css = `
  /* slinger met lampjes bovenaan */
  .xm-garland { position: fixed; top: 0; left: 0; right: 0; height: 22px; z-index: 5; pointer-events: none; }
  .xm-garland svg { width: 100%; height: 22px; display: block; }
  .xm-bulb { animation: xmTwinkle 2.4s ease-in-out infinite; }
  @keyframes xmTwinkle { 50% { opacity: .35; } }
  body.xm .wrap { padding-top: 30px; position: relative; z-index: 1; }
  /* groet */
  .xm-greet { display: inline-flex; align-items: center; gap: 6px; margin: 8px 0 0; padding: 4px 10px;
    border-radius: 999px; font-size: 13px; font-weight: 600; color: #b3261e; background: #fdecea; }
  .xm-greet svg { width: 14px; height: 14px; }
  /* kleine kerstaccenten, data-kleuren blijven ongewijzigd */
  body.xm .picker select { border-color: #c9e3cf; }
  body.xm h2::after { content: " ❄"; color: #7fb3d9; font-weight: 400; }
  /* sneeuw: achter de inhoud, valt nooit over de cijfers */
  .xm-snow { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
  @media (prefers-color-scheme: dark) {
    .xm-greet { color: #ffb4ab; background: #3b1d1b; }
    body.xm .picker select { border-color: #2f4a36; }
  }
  @media (prefers-reduced-motion: reduce) { .xm-bulb { animation: none; } }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function start() {
    document.body.classList.add('xm');

    // Slinger: golvend snoer met rode, groene, gouden en blauwe lampjes (meeschalend met de schermbreedte)
    const g = document.createElement('div'); g.className = 'xm-garland'; g.setAttribute('aria-hidden', 'true');
    document.body.appendChild(g);
    const cols = ['#d62828', '#2a9d4b', '#f2b705', '#1f7ad6'];
    const drawGarland = () => {
      const W = Math.max(320, innerWidth), n = Math.round(W / 36), sp = W / n;
      let path = 'M0 5', bulbs = '';
      for (let i = 1; i <= n; i++) path += ` Q${(i - .5) * sp} 11 ${i * sp} 5`;
      for (let i = 0; i < n; i++) {
        const x = (i + .5) * sp;
        bulbs += `<rect x="${x - 1.6}" y="7" width="3.2" height="3" rx="1" fill="#2f5d3a"/>`
          + `<ellipse class="xm-bulb" cx="${x}" cy="14.5" rx="3.6" ry="5" fill="${cols[i % 4]}" style="animation-delay:${(i % 5) * .45}s"/>`;
      }
      g.innerHTML = `<svg viewBox="0 0 ${W} 22" width="${W}" height="22"><path d="${path}" fill="none" stroke="#2f5d3a" stroke-width="1.6"/>${bulbs}</svg>`;
    };
    drawGarland(); addEventListener('resize', drawGarland);

    // Groet onder "Waterhoogte"
    const sub = document.querySelector('.sublabel');
    if (sub) {
      const greet = document.createElement('div'); greet.className = 'xm-greet';
      greet.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#2a9d4b" d="M12 2l4 6h-2.5l4 5H15l4 6H5l4-6H6.5l4-5H8z"/><rect x="10.5" y="19" width="3" height="3" fill="#8a5a2b"/></svg>Fijne feestdagen';
      sub.after(greet);
    }

    // Sneeuw (niet bij 'minder beweging')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'xm-snow'; c.setAttribute('aria-hidden', 'true');
    document.body.prepend(c);
    const ctx = c.getContext('2d');
    const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
    let w, h, dpr, flakes = [];
    const resize = () => {
      dpr = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight;
      c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const want = Math.round(Math.min(70, w * h / 9000));
      while (flakes.length < want) flakes.push(newFlake(true));
      flakes.length = want;
    };
    const newFlake = (anywhere) => ({ x: Math.random() * w, y: anywhere ? Math.random() * h : -6,
      r: 1 + Math.random() * 2.4, vy: .3 + Math.random() * .7, sway: Math.random() * 6.28, sp: .005 + Math.random() * .01 });
    resize(); addEventListener('resize', resize);
    let last = 0;
    (function tick(t) {
      requestAnimationFrame(tick);
      if (document.hidden || t - last < 33) return; // ~30 beelden per seconde is genoeg
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = dark() ? 'rgba(255,255,255,.75)' : 'rgba(150,190,225,.75)';
      ctx.beginPath();
      for (const f of flakes) {
        f.y += f.vy; f.sway += f.sp; f.x += Math.sin(f.sway) * .4;
        if (f.y > h + 6) Object.assign(f, newFlake(false));
        ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, 6.283);
      }
      ctx.fill();
    })(0);
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
