/* inspect.js: the farid-senpai.com inspector cursor, for any page.
   The normal arrow stays; a dotted target box with corner ticks follows it, with a line out to a
   small label that reads like a T24 screen:
     ■ READING                 what you seem to be doing (from speed, clicks and what's under you)
     X.525 Y.453 S.12          where you are, as a share of the window and of the page
     LINK:1:1=LINKEDIN         the thing under the pointer, written as an OFS field
   A small button in the bottom-right corner switches between inspect (the default) and plain;
   the choice is remembered. Mouse only, never over a <canvas> (games, charts), takes no clicks. */
(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MONO = 'ui-monospace, "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace';

  const css = document.createElement('style');
  css.textContent = `
  .insp { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; opacity: 0; transition: opacity .2s; }
  .insp.on { opacity: 1; }
  .insp > * { position: absolute; left: 0; top: 0; will-change: transform; }
  .insp-box { width: 30px; height: 30px; overflow: visible; transition: transform .08s; }
  .insp-box rect { fill: rgba(125,211,252,.06); stroke: rgba(125,211,252,.55); stroke-width: 1; stroke-dasharray: 2 3; }
  .insp-box path { fill: none; stroke: #7dd3fc; stroke-width: 1.5; }
  .insp-lead { width: 100%; height: 100%; overflow: visible; }
  .insp-lead line { stroke: rgba(125,211,252,.5); stroke-width: 1; stroke-dasharray: 3 3; }
  .insp-tag { font: 10px/1.45 ${MONO}; letter-spacing: .04em; color: #93a0b8; white-space: nowrap; text-align: left;
    background: rgba(12,12,14,.88); border: 1px solid rgba(125,211,252,.35); border-radius: 4px; padding: 5px 8px;
    backdrop-filter: blur(4px); box-shadow: 0 6px 18px -8px rgba(0,0,0,.8); }
  .insp-st { display: flex; align-items: center; gap: 6px; color: #e6ebf5; font-weight: 600; }
  .insp-st i { width: 7px; height: 7px; border-radius: 1px; background: #34d399; }
  .insp-el { color: #7dd3fc; }
  .insp-el[hidden] { display: none; }
  .insp-btn { position: fixed; right: 16px; bottom: 14px; z-index: 2147482999; font: 11px ${MONO}; letter-spacing: .06em; color: #93a0b8; cursor: pointer;
    background: rgba(21,21,24,.8); border: 1px solid #26262b; border-radius: 999px; padding: 5px 12px; backdrop-filter: blur(6px); }
  .insp-btn b { color: #e6ebf5; font-weight: 500; }
  .insp-btn:hover { border-color: #4f9dff; color: #e6ebf5; }`;
  document.head.append(css);

  const hud = document.createElement('div');
  hud.className = 'insp'; hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = '<svg class="insp-box" viewBox="0 0 30 30"><rect x="1" y="1" width="28" height="28"/>' +
    '<path d="M1 7V1h6M23 1h6v6M29 23v6h-6M7 29H1v-6"/></svg><svg class="insp-lead"><line/></svg>' +
    '<div class="insp-tag"><div class="insp-st"><i></i><b>READY</b></div><div class="insp-xy"></div><div class="insp-el"></div></div>';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'insp-btn';
  document.body.append(hud, btn);
  const box = hud.querySelector('.insp-box'), line = hud.querySelector('.insp-lead line');
  const tag = hud.querySelector('.insp-tag'), st = tag.querySelector('b'), dot = tag.querySelector('i'), xy = tag.querySelector('.insp-xy'), elx = tag.querySelector('.insp-el');

  let mode = 'inspect';
  try { if (localStorage.getItem('fspCursor') === 'plain') mode = 'plain'; } catch (e) {}
  const label = () => { btn.innerHTML = `⌖ cursor: <b>${mode}</b>`; btn.title = `Cursor: ${mode}. Click to switch.`; };
  btn.addEventListener('click', () => { mode = mode === 'inspect' ? 'plain' : 'inspect'; try { localStorage.setItem('fspCursor', mode); } catch (e) {} label(); wake(); });
  label();

  let x = -100, y = -100, bx = -100, by = -100, last = 0, speed = 0, down = 0, inside = false, target = null, raf = 0;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now(), dt = Math.max(1, now - last);
    speed = speed * 0.8 + (Math.hypot(e.clientX - x, e.clientY - y) / dt) * 0.2;
    x = e.clientX; y = e.clientY; last = now; inside = true; target = e.target;
    wake();
  }, { passive: true });
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { down = performance.now(); wake(); } }, { passive: true });
  document.addEventListener('pointerleave', () => { inside = false; wake(); });
  addEventListener('blur', () => { inside = false; wake(); });
  addEventListener('scroll', wake, { passive: true });

  // the thing under the pointer, as an OFS field: TYPE:1:1=TEXT
  const word = el => (el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('placeholder') || el.textContent || '')
    .replace(/\s+/g, ' ').trim().toUpperCase().replace(/[^A-Z0-9₵$€&]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 22);
  function field(el) {
    if (!el || !el.closest) return '';
    const hit = el.closest('a, button, input, textarea, select, h1, h2, h3, h4, img, td, th, li, p, label, pre, code');
    if (!hit || hit.closest('.insp, .insp-btn')) return '';
    const kind = hit.matches('a') ? 'LINK' : hit.matches('button') ? 'BTN' : hit.matches('input, textarea, select') ? 'FIELD'
      : hit.matches('h1, h2, h3, h4') ? 'TITLE' : hit.matches('img') ? 'IMG' : hit.matches('td, th') ? 'CELL' : hit.matches('pre, code') ? 'CODE' : 'TEXT';
    const head = hit.matches('a') && hit.querySelector('h2, h3, h4');      // a card: its title, not all of its text
    const w = word(head || hit);
    return w ? `${kind}:1:1=${w}` : '';
  }
  function state(now) {
    if (now - down < 450) return ['CLICK', '#f5c542'];
    if (now - last > 2500) return ['IDLE', '#6b7280'];
    if (speed > 1.1) return ['SCANNING', '#7dd3fc'];
    if (target && target.closest && target.closest('a, button, select, [role="button"]')) return ['POINTING', '#4f9dff'];
    if (target && target.closest && target.closest('input, textarea')) return ['TYPING', '#a78bfa'];
    return ['READING', '#34d399'];
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  let lastF = null, lastS = '';
  function tick(now) {
    raf = 0;
    const overCanvas = target && target.closest && target.closest('canvas, .insp-btn');
    const show = inside && mode === 'inspect' && !overCanvas;
    if (show && !hud.classList.contains('on')) { bx = x; by = y; }      // appear at the pointer, don't fly in
    hud.classList.toggle('on', show);
    if (!show) return;
    const k = still ? 1 : 0.35;
    bx += (x - bx) * k; by += (y - by) * k;
    box.style.transform = `translate(${bx - 15}px, ${by - 15}px) scale(${now - down < 180 ? 0.8 : 1})`;
    // label up and to the right, flipped near the edges
    const right = x < innerWidth - 230, up = y > 90;
    const tx = bx + (right ? 34 : -34 - tag.offsetWidth), ty = by + (up ? -34 - tag.offsetHeight : 34);
    tag.style.transform = `translate(${tx}px, ${ty}px)`;
    line.setAttribute('x1', bx + (right ? 11 : -11)); line.setAttribute('y1', by + (up ? -11 : 11));
    line.setAttribute('x2', right ? tx : tx + tag.offsetWidth); line.setAttribute('y2', up ? ty + tag.offsetHeight : ty);
    const [s, c] = state(now);
    if (s !== lastS) { st.textContent = s; dot.style.background = c; lastS = s; }
    const page = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    xy.textContent = `X.${String(Math.round(x / innerWidth * 1000)).padStart(3, '0')} Y.${String(Math.round(y / innerHeight * 1000)).padStart(3, '0')} S.${String(Math.round(scrollY / page * 100)).padStart(2, '0')}`;
    const f = field(target);
    if (f !== lastF) { elx.textContent = f; elx.hidden = !f; lastF = f; }
    if (Math.abs(x - bx) > 0.3 || Math.abs(y - by) > 0.3 || now - down < 500 || now - last < 2600) wake();
  }
})();
