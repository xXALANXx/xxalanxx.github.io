/**
 * Dot-mesh background driven by a small, heavily damped 2D wave simulation (one cell per dot).
 *
 * - The surface swells gently on its own.
 * - The cursor presses a small, shallow dent; moving it leaves a soft wake that dies out quickly.
 * - Holding the mouse (or a finger) down sinks the dent deep. Drag to move it.
 *   It stays pressed in until release, then springs back.
 * - Wave speed varies a little across the surface, so ripples are irregular rather than perfect rings.
 *
 * Plain 2D canvas, no libraries. Respects prefers-reduced-motion and pauses when the tab is hidden.
 * Usage: MKWave.start(canvasElement, { quiet: { w: 420, h: 520 } })
 *   quiet: a top-left area where dots are dimmed so text stays readable.
 */
window.MKWave = (function () {
  const SPACING = 22;      // px between dots (and sim cells)
  const STEP = 1 / 60;     // fixed simulation step (s)
  const C2 = 0.2;          // average wave speed squared, in cells per step (must stay < 0.5)
  const SPEED_VARY = 0.35; // +/- share of wave speed that varies across the surface
  const VEL_KEEP = 0.95;   // share of each cell's velocity kept per step (lower = calmer, less bounce)
  const SETTLE = 0.996;    // slow pull of the whole surface back to flat
  const LIFT = 6;          // px of on-screen shift per unit of height
  const LEVELS = 10;       // alpha buckets, so fillStyle only changes 10 times a frame
  const DOT = 2;           // base dot size (px)

  // cursor dent
  const HOVER_DEPTH = 1.1;   // shallow dent that always follows the cursor
  const HOVER_RADIUS = 2.0;  // cells
  const PRESS_DEPTH = 5.9;  // deep dent while the mouse is held (same intensity as before)
  const PRESS_RADIUS = 3.2;  // cells
  const GRIP = 0.3;          // how firmly the surface is pulled to the dent shape each step
  const SINK_RATE = 0.12;    // per step, how fast the dent deepens after pressing
  const FOLLOW = 0.25;       // per step, how closely the dent tracks the pointer
  const REBOUND_PAUSE = 0.5; // s after release before the shallow hover dent fades back in

  function start(canvas, opts = {}) {
    const ctx = canvas.getContext("2d");
    // dimmed area behind the text; eases toward quietTarget so it grows smoothly when a list opens
    let quietTarget = { ...(opts.quiet || { w: 420, h: 520 }) };
    const quiet = { x0: 0, y0: 0, ...quietTarget };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, cols = 0, rows = 0;
    let u = new Float32Array(0), prev = new Float32Array(0), next = new Float32Array(0), speed = new Float32Array(0);
    let blend = 1; // 0..1 between the previous and current sim step, for smooth drawing
    const buckets = Array.from({ length: LEVELS }, () => []);
    const ph = [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28];

    const p = {
      x: 0, y: 0,        // pointer (px)
      dx: 0, dy: 0,      // eased dent centre (px)
      inside: false, down: false,
      depth: 0,          // current dent depth
      hover: 0,          // 0..1, fades the shallow dent in and out
      releasedAt: -99
    };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / SPACING) + 2;
      rows = Math.ceil(H / SPACING) + 2;
      u = new Float32Array(cols * rows);
      prev = new Float32Array(cols * rows);
      next = new Float32Array(cols * rows);
      // smooth, irregular wave-speed map so ripples bend instead of forming perfect circles
      speed = new Float32Array(cols * rows);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const n =
            0.45 * Math.sin(i * 0.31 + ph[0]) * Math.sin(j * 0.27 + ph[1]) +
            0.35 * Math.sin((i + j) * 0.19 + ph[2]) +
            0.2 * Math.sin((i - 2 * j) * 0.43 + ph[3]);
          speed[j * cols + i] = C2 * (1 + SPEED_VARY * n);
        }
      }
      if (reduce) draw(0);
    }

    // ---------- input ----------
    const now = () => performance.now() / 1000;
    function move(x, y) {
      if (!p.inside) { p.dx = x; p.dy = y; p.inside = true; }
      p.x = x; p.y = y;
    }
    function press(x, y) { move(x, y); p.down = true; }
    function release() {
      if (!p.down) return;
      p.down = false;
      p.depth = 0;          // let go at once so the surface springs back
      p.hover = 0;
      p.releasedAt = now();
    }

    window.addEventListener("mousemove", (e) => move(e.clientX, e.clientY), { passive: true });
    window.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      // don't start a text selection when pressing on empty background
      if (!e.target.closest("a, button, input, textarea")) e.preventDefault();
      press(e.clientX, e.clientY);
    });
    window.addEventListener("mouseup", release);
    window.addEventListener("blur", release);
    document.addEventListener("mouseleave", () => { p.inside = false; });
    window.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (t) press(t.clientX, t.clientY); }, { passive: true });
    window.addEventListener("touchmove", (e) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
    window.addEventListener("touchend", () => { release(); p.inside = false; });
    window.addEventListener("touchcancel", () => { release(); p.inside = false; });
    window.addEventListener("resize", resize);

    // ---------- simulation ----------
    const toCol = (x) => (x + SPACING / 2) / SPACING;
    const toRow = (y) => (y + SPACING / 2) / SPACING;

    /** Pull the surface toward a soft gaussian bowl around (gx, gy). No hard edge, so the wake stays smooth. */
    function pressBowl(gx, gy, depth, radius) {
      const r = Math.ceil(radius * 2.2);
      const ci = Math.round(gx), cj = Math.round(gy);
      const inv = 1 / (radius * radius);
      for (let j = cj - r; j <= cj + r; j++) {
        if (j < 1 || j >= rows - 1) continue;
        for (let i = ci - r; i <= ci + r; i++) {
          if (i < 1 || i >= cols - 1) continue;
          const g = Math.exp(-((i - gx) ** 2 + (j - gy) ** 2) * inv);
          if (g < 0.01) continue;
          const k = j * cols + i;
          u[k] += (-depth * g - u[k]) * GRIP * g;
        }
      }
    }

    function step(t) {
      // 1. dent depth and position
      const hoverTarget = p.inside && t - p.releasedAt > REBOUND_PAUSE ? 1 : 0;
      p.hover += (hoverTarget - p.hover) * 0.03;
      const target = p.down ? PRESS_DEPTH : HOVER_DEPTH * p.hover;
      p.depth += (target - p.depth) * (p.down ? SINK_RATE : 0.05);
      p.dx += (p.x - p.dx) * FOLLOW;
      p.dy += (p.y - p.dy) * FOLLOW;

      // 2. damped wave equation: keep only part of each cell's velocity, with uneven wave speed
      for (let j = 1; j < rows - 1; j++) {
        for (let i = 1; i < cols - 1; i++) {
          const k = j * cols + i;
          const lap = u[k - 1] + u[k + 1] + u[k - cols] + u[k + cols] - 4 * u[k];
          next[k] = (u[k] + (u[k] - prev[k]) * VEL_KEEP + speed[k] * lap) * SETTLE;
        }
      }
      const tmp = prev; prev = u; u = next; next = tmp;

      // 3. press the dent in (after the step, so it holds its shape)
      if (p.depth > 0.02) {
        const f = Math.min(1, p.depth / PRESS_DEPTH);
        const radius = HOVER_RADIUS + (PRESS_RADIUS - HOVER_RADIUS) * (p.down ? 1 : f);
        pressBowl(toCol(p.dx), toRow(p.dy), p.depth, radius);
      }
    }

    // ---------- drawing ----------
    function draw(t) {
      for (const k of ["x0", "y0", "w", "h"]) quiet[k] += ((quietTarget[k] || 0) - (quiet[k] || 0)) * 0.12;
      ctx.clearRect(0, 0, W, H);
      for (let l = 0; l < LEVELS; l++) buckets[l].length = 0;

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const bx = i * SPACING - SPACING / 2;
          const by = j * SPACING - SPACING / 2;
          // gentle background swell (as in the first version)
          const swell = 0.55 * Math.sin(bx * 0.0075 + t * 0.55) + 0.4 * Math.sin(by * 0.0105 - t * 0.42 + bx * 0.0032);
          const k = j * cols + i;
          const w = prev[k] + (u[k] - prev[k]) * blend; // interpolated, so motion is smooth on any refresh rate
          const h = swell + w;

          let x = bx, y = by - h * LIFT;
          // in a dip, draw dots pulled toward the dent's centre so it reads as a funnel going in
          if (w < -0.2) {
            const pull = Math.min(0.3, -w * 0.055);
            x += (p.dx - bx) * pull;
            y += (p.dy - by) * pull;
          }

          // brightness follows the swell; the dent only dims dots slightly (they never vanish)
          const qx = Math.max(0, bx - quiet.w, quiet.x0 - bx) / 220, qy = Math.max(0, by - quiet.h, quiet.y0 - by) / 220;
          const q = Math.min(1, 0.18 + Math.hypot(qx, qy)); // 0.18: dots behind the text are dimmed to 18%
          const a = Math.min(1, Math.max(0.16, 0.58 + swell * 0.24 + Math.max(-0.6, w) * 0.2) * q);
          const level = Math.min(LEVELS - 1, Math.floor(a * LEVELS));
          if (level < 1) continue;
          const size = h >= 0 ? DOT + Math.min(h, 3) * 0.45 : Math.max(DOT * 0.75, DOT + h * 0.08);
          buckets[level].push(x, y, size);
        }
      }

      for (let l = 1; l < LEVELS; l++) {
        const b = buckets[l];
        if (!b.length) continue;
        ctx.fillStyle = `rgba(236,232,223,${(l / LEVELS).toFixed(2)})`;
        for (let k = 0; k < b.length; k += 3) {
          const s = b[k + 2];
          ctx.fillRect(b[k] - s / 2, b[k + 1] - s / 2, s, s);
        }
      }
    }

    // ---------- loop (fixed timestep, interpolated drawing) ----------
    const state = {
      frames: 0,
      /** move the dimmed text area, e.g. when a dropdown opens */
      setQuiet(q) { quietTarget = { ...q }; if (reduce) { Object.assign(quiet, q); draw(0); } },
      get pointer() { return { ...p }; },
      get maxHeight() { let m = 0; for (const v of u) m = Math.max(m, Math.abs(v)); return m; },
      /** height at a screen point */
      heightAt(x, y) { const i = Math.round(toCol(x)), j = Math.round(toRow(y)); return u[j * cols + i]; },
      /** run n simulation steps right now (for testing) */
      debugStep(n) { for (let k = 0; k < n; k++) step(now()); blend = 1; draw(now()); }
    };
    let acc = 0, last = 0;
    function loop(ms) {
      const t = ms / 1000;
      if (!document.hidden) {
        acc += Math.min(0.1, last ? t - last : 0);
        let n = 0;
        while (acc >= STEP && n < 4) { step(t); acc -= STEP; n++; }
        if (n === 4) acc = 0;
        blend = acc / STEP;
        draw(t);
        state.frames++;
      }
      last = t;
      requestAnimationFrame(loop);
    }

    resize();
    if (!reduce) requestAnimationFrame(loop);
    return state; // handy for debugging in the console
  }

  return { start };
})();
