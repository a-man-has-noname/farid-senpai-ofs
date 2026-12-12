/* ledger.js: the farid-senpai.com "ledger" background, for any page.
   Adds a fixed canvas and a dark overlay behind the page, then draws a monospace grid over faint
   diagonal hatching. Slow value noise decides each cell: empty, an OFS separator (, : = / ^) or,
   where it peaks, a currency sign (₵ $ €). The cells brighten around the pointer and the field
   scrolls with the page.
   Options on the script tag:
     data-glyphs  how bright the characters are, 1 = as on farid-senpai.com (default 1)
     data-shade   how dark the overlay is, 0 to 1 (default .45)
   Runs at 15 fps while the tab is visible; still with reduced motion. */
(() => {
  const me = document.currentScript;
  const GLYPHS = +(me && me.dataset.glyphs) || 1, SHADE = me && me.dataset.shade != null ? +me.dataset.shade : 0.45;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas'), shade = document.createElement('div');
  canvas.setAttribute('aria-hidden', 'true'); shade.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none';
  shade.style.cssText = `position:fixed;inset:0;z-index:-1;pointer-events:none;background:rgba(6,7,10,${SHADE})`;
  document.body.prepend(shade); document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  // value noise
  const P = new Uint8Array(512);
  { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const p = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const fade = t => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
  const h3 = (x, y, z) => P[P[P[x & 255] + (y & 255)] + (z & 255)] / 255;
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = fade(x - X), fy = fade(y - Y), fz = fade(z - Z);
    return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), fx), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), fx), fy),
             l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), fx), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), fx), fy), fz);
  }

  const CW = 11, CH = 18, SEP = [',', ':', '=', '/', '^'], CUR = ['₵', '$', '€'];
  const hatch = document.createElement('canvas');
  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    cols = Math.ceil(W / CW); rows = Math.ceil(H / CH) + 1;
    hatch.width = W * dpr; hatch.height = H * dpr;
    const g = hatch.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(125,211,252,0.045)'; g.lineWidth = 1; g.beginPath();
    for (let x = -H; x < W; x += 7) { g.moveTo(x, H); g.lineTo(x + H, 0); }
    g.stroke();
  }

  const pointer = { x: -1e4, y: -1e4, seen: 0 };
  addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = performance.now(); }, { passive: true });

  let glow = 0, gx = -1e4, gy = -1e4, scroll = 0;
  function draw(t) {
    const now = performance.now(), z = t / 1000 * 0.08;
    const near = now - pointer.seen < 3000;
    glow += ((near ? 1 : 0) - glow) * (near ? 0.2 : 0.05);
    if (gx < -1e3) { gx = pointer.x; gy = pointer.y; }
    gx += (pointer.x - gx) * 0.4; gy += (pointer.y - gy) * 0.4;
    scroll += (scrollY / CH * 0.3 - scroll) * 0.25;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(hatch, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '13px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const off = scroll % 1, base = Math.floor(scroll);
    for (let j = -1; j <= rows; j++) {
      const wj = j + base, y = (j - off) * CH + CH / 2;
      for (let i = 0; i < cols; i++) {
        // stretched sideways, so the pattern runs in bands like rows of a statement
        let v = noise(i * 0.075, wj * 0.16, z) * 0.75 + noise(i * 0.21, wj * 0.4, z * 1.9 + 4) * 0.25;
        const x = i * CW + CW / 2;
        let boost = 0;
        if (glow > 0.01) { boost = glow * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / (170 * 170)); v += 0.14 * boost; }
        if (v < 0.56) continue;
        const pick = h3(i, wj, 3) * 0.999;                       // fixed per cell, so glyphs don't flicker
        const ch = v > 0.68 ? CUR[(pick * CUR.length) | 0] : SEP[(pick * SEP.length) | 0];
        const a = Math.min(0.5, (v - 0.56) * 1.3 + 0.05 + boost * 0.4) * GLYPHS;
        ctx.fillStyle = v > 0.77 ? `rgba(243,242,238,${a})` : `rgba(125,211,252,${a})`;
        ctx.fillText(ch, x, y);
      }
    }
  }

  let raf = 0, prev = 0;
  const loop = t => { raf = requestAnimationFrame(loop); if (t - prev < 66) return; prev = t; draw(t); };
  const run = () => { cancelAnimationFrame(raf); if (reduce) draw(0); else if (!document.hidden) raf = requestAnimationFrame(loop); };
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); run(); }, 150); });
  document.addEventListener('visibilitychange', run);
  size(); run();
})();
