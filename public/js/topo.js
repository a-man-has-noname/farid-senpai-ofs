/* topo.js: the farid-senpai.com contour-map background, for any page.
   Adds a fixed canvas and a dark overlay behind the page, then draws slowly drifting
   contour lines (3D value noise traced with marching squares). The pointer raises a hill
   and lights the lines around it, clicks send a ripple out, and the map pans as you scroll.
   Options on the script tag:
     data-lines  how bright the lines are, 1 = as on farid-senpai.com (default 1)
     data-shade  how dark the overlay is, 0 to 1 (default .45)
   Runs at 30 fps while the tab is visible; still with reduced motion. */
(() => {
  const me = document.currentScript;
  const LINES = +(me && me.dataset.lines) || 1, SHADE = me && me.dataset.shade != null ? +me.dataset.shade : 0.45;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas'), shade = document.createElement('div');
  canvas.setAttribute('aria-hidden', 'true'); shade.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none';
  shade.style.cssText = `position:fixed;inset:0;z-index:-1;pointer-events:none;background:rgba(6,7,10,${SHADE})`;
  document.body.prepend(shade); document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  // value noise
  const P = new Uint8Array(512);
  { let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const p = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const fade = t => t * t * (3 - 2 * t);
  const h3 = (x, y, z) => P[P[P[x & 255] + (y & 255)] + (z & 255)] / 255;
  const l = (a, b, t) => a + (b - a) * t;
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = fade(x - X), fy = fade(y - Y), fz = fade(z - Z);
    return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), fx), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), fx), fy),
             l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), fx), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), fx), fy), fz);
  }

  const CELL = 14, LEVELS = 22;
  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, field = null;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL); field = new Float32Array((cols + 1) * (rows + 1));
  }

  const pointer = { x: -1e4, y: -1e4, seen: 0 };
  addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = performance.now(); }, { passive: true });
  const ripples = [];
  addEventListener('pointerdown', e => { if (ripples.length < 4) ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() }); }, { passive: true });

  let hill = 0, hx = -1e4, hy = -1e4, scroll = 0;
  function draw(t) {
    const now = performance.now(), z = t / 1000 * 0.045;
    const near = now - pointer.seen < 3000;
    hill += ((near ? 1 : 0) - hill) * (near ? 0.18 : 0.04);
    if (hx < -1e3) { hx = pointer.x; hy = pointer.y; }
    hx += (pointer.x - hx) * 0.35; hy += (pointer.y - hy) * 0.35;
    scroll += (scrollY * 0.35 - scroll) * 0.25;
    for (let r = ripples.length - 1; r >= 0; r--) if (now - ripples[r].t0 > 2600) ripples.splice(r, 1);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const x = i * CELL, y = j * CELL, wy = y + scroll;
      let v = noise(x * 0.0042, wy * 0.0042, z) * 0.7 + noise(x * 0.011, wy * 0.011, z * 1.7 + 9) * 0.3;
      if (hill > 0.01) v += 0.42 * hill * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2) / (190 * 190));
      for (const rp of ripples) {
        const age = (now - rp.t0) / 1000, d = Math.hypot(x - rp.x, y - rp.y), front = age * 420;
        if (Math.abs(d - front) < 90) v += 0.12 * Math.cos((d - front) / 90 * Math.PI / 2) * (1 - age / 2.6);
      }
      field[j * (cols + 1) + i] = v;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0c0c0e'; ctx.fillRect(0, 0, W, H);
    const minor = new Path2D(), major = new Path2D();
    for (let k = 1; k < LEVELS; k++) {
      const lv = 0.12 + (k / LEVELS) * 0.95, path = k % 5 === 0 ? major : minor;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = field[j * (cols + 1) + i], b = field[j * (cols + 1) + i + 1], c = field[(j + 1) * (cols + 1) + i + 1], d = field[(j + 1) * (cols + 1) + i];
        const idx = (a > lv) | ((b > lv) << 1) | ((c > lv) << 2) | ((d > lv) << 3);
        if (idx === 0 || idx === 15) continue;
        const x = i * CELL, y = j * CELL;
        const top = [x + CELL * (lv - a) / (b - a), y], right = [x + CELL, y + CELL * (lv - b) / (c - b)];
        const bot = [x + CELL * (lv - d) / (c - d), y + CELL], lft = [x, y + CELL * (lv - a) / (d - a)];
        const seg = (p, q) => { path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]); };
        switch (idx) {
          case 1: case 14: seg(lft, top); break;
          case 2: case 13: seg(top, right); break;
          case 3: case 12: seg(lft, right); break;
          case 4: case 11: seg(right, bot); break;
          case 5: seg(lft, top); seg(right, bot); break;
          case 6: case 9: seg(top, bot); break;
          case 7: case 8: seg(lft, bot); break;
          case 10: seg(top, right); seg(lft, bot); break;
        }
      }
    }
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(125,211,252,${0.085 * LINES})`; ctx.stroke(minor);
    ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(125,211,252,${0.2 * LINES})`; ctx.stroke(major);
    if (hill > 0.02) {
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 260);
      g.addColorStop(0, `rgba(125,211,252,${0.4 * hill * LINES})`); g.addColorStop(0.45, `rgba(79,157,255,${0.16 * hill * LINES})`); g.addColorStop(1, 'rgba(79,157,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.stroke(minor); ctx.lineWidth = 1.3; ctx.stroke(major);
    }
  }

  let raf = 0, prev = 0;
  const loop = t => { raf = requestAnimationFrame(loop); if (t - prev < 33) return; prev = t; draw(t); };
  const run = () => { cancelAnimationFrame(raf); if (reduce) draw(0); else if (!document.hidden) raf = requestAnimationFrame(loop); };
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); run(); }, 150); });
  document.addEventListener('visibilitychange', run);
  size(); run();
})();
