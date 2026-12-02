// Eenmalige melding om de site als app te installeren.
// - Android/Chromium: knop "Installeren" opent de installatievraag van het toestel.
// - iOS: korte uitleg (Deel > Zet op beginscherm); Safari kent geen installatieknop voor sites.
// De melding verschijnt maximaal één keer per toestel/browser: zodra hij getoond is,
// wordt dat onthouden, ook als de gebruiker er niets mee doet.
(() => {
  const KEY = 'wad-install-prompt-shown';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let shown;
  try { shown = localStorage.getItem(KEY) === '1'; } catch (_) { shown = true; } // geen opslag: nooit tonen, anders elke keer
  if (standalone) return;
  if (shown) {
    // Al eens getoond: ook de eigen installatiebalk van Chrome onderdrukken. Installeren kan nog via het browsermenu.
    addEventListener('beforeinstallprompt', e => e.preventDefault());
    return;
  }

  const markShown = () => { try { localStorage.setItem(KEY, '1'); } catch (_) {} };
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  const css = `
  .inst { position: fixed; left: 10px; right: 10px; bottom: calc(10px + env(safe-area-inset-bottom)); z-index: 9999;
    max-width: 520px; margin: 0 auto; display: flex; gap: 12px; align-items: center; padding: 12px 12px 12px 14px;
    background: #fff; color: #15202b; border-radius: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.22);
    font: 14px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; animation: instIn .25s ease-out; }
  @keyframes instIn { from { transform: translateY(20px); opacity: 0; } }
  .inst img { width: 44px; height: 44px; border-radius: 10px; flex: none; }
  .inst .t { flex: 1; min-width: 0; }
  .inst b { display: block; font-size: 15px; }
  .inst .s { color: #5f6b78; font-size: 13px; }
  .inst .s svg { width: 15px; height: 15px; vertical-align: -2px; fill: #0a74c4; }
  .inst .btns { display: flex; flex-direction: column; gap: 6px; flex: none; }
  .inst button { font: inherit; font-weight: 600; border-radius: 10px; padding: 8px 14px; cursor: pointer; border: 0; touch-action: manipulation; }
  .inst .yes { background: #0a74c4; color: #fff; }
  .inst .no { background: transparent; color: #5f6b78; padding: 4px 14px; }
  @media (prefers-color-scheme: dark) {
    .inst { background: #1f2730; color: #eef2f6; } .inst .s, .inst .no { color: #9aa6b2; } .inst .s svg { fill: #4fb0f5; }
  }`;

  function show(html, onYes) {
    markShown();
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const el = document.createElement('div');
    el.className = 'inst'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'App installeren');
    el.innerHTML = html;
    document.body.appendChild(el);
    const close = () => el.remove();
    el.querySelector('.no')?.addEventListener('click', close);
    el.querySelector('.yes')?.addEventListener('click', () => { close(); onYes && onYes(); });
  }

  const ICON = '<img src="/icons/icon-192.png" alt="">';

  if (isIOS) {
    // Even wachten zodat de pagina eerst rustig laadt.
    addEventListener('load', () => setTimeout(() => show(`${ICON}
      <div class="t"><b>Zet Waterhoogte op je beginscherm</b>
        <span class="s">Tik op <svg viewBox="0 0 24 24" aria-label="Deel"><path d="M12 2l4 4-1.4 1.4L13 5.8V15h-2V5.8L9.4 7.4 8 6l4-4zM5 10h3v2H6v8h12v-8h-2v-2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1z"/></svg>
        <b style="display:inline;font-size:inherit">Deel</b> en kies <b style="display:inline;font-size:inherit">Zet op beginscherm</b>.</span></div>
      <div class="btns"><button class="no" style="padding:8px 14px">OK</button></div>`), 1500));
    return;
  }

  // Android / Chromium: de browser meldt zelf wanneer installeren kan.
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); // geen standaard-balk van Chrome; wij tonen onze eigen melding (eenmalig)
    if (document.querySelector('.inst')) return;
    try { if (localStorage.getItem(KEY) === '1') return; } catch (_) { return; }
    show(`${ICON}
      <div class="t"><b>Waterhoogte als app</b><span class="s">Snel openen vanaf je startscherm, ook zonder bereik.</span></div>
      <div class="btns"><button class="yes">Installeren</button><button class="no">Niet nu</button></div>`,
      () => e.prompt().catch(() => {}));
  });
  addEventListener('appinstalled', markShown);
})();
