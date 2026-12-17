/**
 * Ridgeline background, in the spirit of a stacked pulsar plot: horizontal lines, left to right,
 * with a band of mountains through the middle. Each line hides the lines behind it.
 *
 * The lines never move out of place. Only their mountains change, in height and width:
 * - Idle: each peak breathes up and down very slightly and slowly.
 * - Moving the mouse raises a peak under it and swells the mountains nearby; faster = higher.
 * - Holding the mouse grows a tall peak and lifts the whole area around it, and it can be dragged.
 * - Letting go drops it back down with a little bounce.
 * Nothing ever dips below a line's baseline.
 *
 * Same API as MKWave, so the page can swap between them:
 *   MKLines.start(canvasElement, { quiet: { w, h }, bg: "#0a0a09" })
 */
window.MKLines = (function () {
  const ROW = 12;          // px between lines
  const SAMPLE = 6;        // px between points along a line
  const STEP = 1 / 60;     // fixed update step (s)
  const MAX_DPR = 1.5;     // thin lines look fine at 1.5x and it saves a lot of drawing on big screens

  // idle mountains
  const PEAKS = 8;           // peaks per line
  const PEAK_HEIGHT = 62;    // px, tallest peaks
  const SHARP = 1.25;        // peak shape: 2 = smooth bell, lower = pointier summit
  const BREATHE = 0.12;      // share of its height a peak gains or loses while idle (small = barely noticeable)
  const BREATHE_SPEED = [0.12, 0.35]; // rad/s, slow
  const ROUGH = 3.2;         // px of jitter in the middle of the band
  const ROUGH_EDGE = 0.3;    // px of jitter out at the edges
  const FLAT = 0.4;          // px: wobble smaller than this is drawn as a straight line (saves drawing work)
  const LINE_ALPHA = 0.92;   // line brightness in the middle (lines are 1 screen pixel wide)
  const EDGE_ALPHA = 0.11;   // line brightness at the far left/right edges
  const EDGE_FADE = 0.38;    // share of the screen, from each side, over which lines fade in

  // cursor
  const HOVER_HEIGHT = 20;   // px, peak under a still cursor
  const MOVE_GAIN = 1.4;     // extra height per px/step of cursor speed
  const MOVE_MAX = 70;       // px, cap on the extra height from moving
  const PRESS_HEIGHT = 190;  // px, held down
  const HOVER_WIDTH = 30;    // px, peak half-width at rest
  const PRESS_WIDTH = 64;    // px, held down
  const SPREAD = 6;          // lines above/below the cursor that also rise
  const SWELL = 1.6;         // how much the existing mountains near the cursor grow when held (x their height)
  const SWELL_RADIUS = 190;  // px
  const SPRING = 0.038;     // pull toward the target height (per step)
  const DAMP = 0.8;          // velocity kept per step: lower = less bounce
  // weight: the peak is pulled toward the cursor by a spring, so it trails behind and carries
  // slightly past where you stop. Held down it's heavier (slower, swings a bit further).
  const HOVER_PULL = 500, HOVER_DRAG = 40;  // stiffness (1/s²) and damping (1/s) while hovering
  const HELD_PULL = 90, HELD_DRAG = 10;    // while the mouse is held: lower = heavier, laggier

  // lookup tables for the peak shapes (exp of a power is slow to compute thousands of times a frame)
  const LUT_N = 512, LUT_MAX = 4;
  const shapeLut = (k) => Float32Array.from({ length: LUT_N + 1 }, (_, i) => Math.exp(-Math.pow((i / LUT_N) * LUT_MAX, k)));
  const PEAK_LUT = shapeLut(SHARP), CURSOR_LUT = shapeLut(SHARP + 0.2), GAUSS_LUT = shapeLut(2);
  const LUT_SCALE = LUT_N / LUT_MAX;

  const rand = (a, b) => a + Math.random() * (b - a);

  function start(canvas, opts = {}) {
    const ctx = canvas.getContext("2d");
    const bg = opts.bg || "#0a0a09";
    let quietTarget = { ...(opts.quiet || { w: 420, h: 520 }) };
    const quiet = { x0: 0, y0: 0, ...quietTarget };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // the dimming behind the text lives on its own canvas on top, redrawn only when the text area changes
    const shade = document.createElement("canvas");
    shade.className = canvas.className;
    shade.setAttribute("aria-hidden", "true");
    canvas.after(shade);
    const sctx = shade.getContext("2d");
    let shadeFor = null;

    let W = 0, H = 0, dpr = 1, rows = 0, pts = 0, centre = 0, band = 0;

    // Lines fade (and look thinner) toward the left and right edges, full strength in the middle.
    // Done with a CSS mask on the canvas: the browser's compositor applies it for free, instead of
    // every line being drawn with a gradient. The page colour shows through where it fades.
    const maskStops = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const a = (EDGE_ALPHA + (LINE_ALPHA - EDGE_ALPHA) * k * k * (3 - 2 * k)) / LINE_ALPHA; // smoothstep
      maskStops.push(`rgba(0,0,0,${a.toFixed(3)}) ${(k * EDGE_FADE * 100).toFixed(1)}%`);
    }
    const maskCss = `linear-gradient(90deg, ${maskStops.join(", ")}, ${[...maskStops].reverse().map((s) =>
      s.replace(/([\d.]+)%$/, (_, v) => `${(100 - parseFloat(v)).toFixed(1)}%`)).join(", ")})`;
    canvas.style.webkitMaskImage = maskCss;
    canvas.style.maskImage = maskCss;
    let lines = [];
    let xs = new Float32Array(0), env = new Float32Array(0), roughAmp = new Float32Array(0), hs = new Float32Array(0), ys = new Float32Array(0);

    const p = {
      x: 0, y: 0, cx: 0, cy: 0, vx: 0, vy: 0, lx: 0, ly: 0,
      inside: false, down: false,
      energy: 0,          // from moving the mouse, fades when still
      amp: 0, vel: 0,     // cursor peak height (px) and its velocity
      width: HOVER_WIDTH
    };

    function roughLine(n) {
      const r = new Float32Array(n);
      let v = 0, vel = 0;
      for (let i = 0; i < n; i++) {
        vel = vel * 0.45 + rand(-1, 1) * 0.7;
        v = v * 0.6 + vel;
        r[i] = v;
      }
      let m = 0;
      for (const x of r) m = Math.max(m, Math.abs(x));
      for (let i = 0; i < n; i++) r[i] /= m || 1;
      return r;
    }

    function makeLines() {
      lines = [];
      for (let j = 0; j < rows; j++) {
        const peaks = [];
        for (let k = 0; k < PEAKS; k++) {
          peaks.push({
            off: (Math.random() + Math.random() + Math.random() - 1.5) / 1.5, // -1..1, bunched in the middle
            width: rand(0.025, 0.09),
            height: Math.pow(Math.random(), 1.8),
            f: rand(BREATHE_SPEED[0], BREATHE_SPEED[1]), ph: rand(0, 6.28)
          });
        }
        lines.push({ peaks, rough: roughLine(pts), cOff: rand(-12, 12), cW: rand(0.7, 1.3), cH: rand(0.75, 1.15) });
      }
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      for (const c of [canvas, shade]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      shadeBox = null; // resizing the canvas already cleared it
      rows = Math.ceil((H + PEAK_HEIGHT + 40) / ROW);
      pts = Math.ceil(W / SAMPLE) + 3;
      const narrow = W < 700;
      centre = W * 0.5; // middle of the whole screen
      band = W * (narrow ? 0.42 : 0.3);
      xs = new Float32Array(pts); env = new Float32Array(pts); roughAmp = new Float32Array(pts); hs = new Float32Array(pts); ys = new Float32Array(pts);
      for (let n = 0; n < pts; n++) {
        const x = (n - 1) * SAMPLE;
        const d = (x - centre) / (band * 1.15);
        xs[n] = x;
        env[n] = Math.exp(-d * d * 2.2);
        roughAmp[n] = ROUGH_EDGE + (ROUGH - ROUGH_EDGE) * env[n];
      }
      makeLines();
      shadeFor = null;
      if (reduce) draw(0);
    }

    // ---------- input ----------
    function move(x, y) {
      if (!p.inside) { p.cx = p.lx = x; p.cy = p.ly = y; p.vx = p.vy = 0; p.inside = true; }
      p.x = x; p.y = y;
    }
    function press(x, y) { move(x, y); p.down = true; }
    function release() { p.down = false; }

    window.addEventListener("mousemove", (e) => move(e.clientX, e.clientY), { passive: true });
    window.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      if (!(e.target.closest && e.target.closest("a, button, input, textarea"))) e.preventDefault();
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

    // ---------- update ----------
    // Runs once per screen refresh with the real frame time, so the cursor peak moves on every frame
    // (60, 120 or 144 Hz) instead of jumping in fixed 60 Hz steps. The constants above are tuned
    // "per 1/60 s"; here they are converted to per-second rates.
    const SPRING_K = SPRING * 3600;          // 1/s²
    const DAMP_C = -Math.log(DAMP) * 60;     // 1/s
    function update(dt) {
      const f60 = dt * 60;                   // this frame, in 1/60 s steps
      const dist = Math.hypot(p.x - p.lx, p.y - p.ly);
      p.lx = p.x; p.ly = p.y;
      p.energy = Math.min(MOVE_MAX, p.energy * Math.pow(0.93, f60) + dist * MOVE_GAIN);
      p.width += ((p.down ? PRESS_WIDTH : HOVER_WIDTH) - p.width) * (1 - Math.pow(0.92, f60));
      // springs for the peak's position and height, in small sub-steps so they behave the same at any frame rate
      const target = !p.inside ? 0 : p.down ? PRESS_HEIGHT : HOVER_HEIGHT + p.energy;
      const pull = p.down ? HELD_PULL : HOVER_PULL, drag = p.down ? HELD_DRAG : HOVER_DRAG;
      const sub = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / sub;
      for (let s = 0; s < sub; s++) {
        p.vx += ((p.x - p.cx) * pull - p.vx * drag) * h;
        p.vy += ((p.y - p.cy) * pull - p.vy * drag) * h;
        p.cx += p.vx * h;
        p.cy += p.vy * h;
        p.vel += ((target - p.amp) * SPRING_K - p.vel * DAMP_C) * h;
        p.amp += p.vel * h;
      }
    }
    const step = () => update(STEP);

    // ---------- drawing ----------
    /**
     * Dim the lines behind the text: a box with a short, soft falloff around the text column.
     * Built from a few gradient fills (a solid middle, four fading sides, four rounded corners),
     * so redrawing it every frame while a dropdown opens costs next to nothing.
     * Drawn in whole device pixels so the pieces meet without seams.
     */
    const SHADE = 0.88, FALL = 90; // how solid the dark area behind the text is (1 = fully solid)
    const shadeRGB = `${parseInt(bg.slice(1, 3), 16)},${parseInt(bg.slice(3, 5), 16)},${parseInt(bg.slice(5, 7), 16)}`;
    const fadeStops = (g) => {
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        g.addColorStop(k, `rgba(${shadeRGB},${(SHADE * (1 - k * k * (3 - 2 * k))).toFixed(3)})`); // smoothstep
      }
      return g;
    };
    let shadeBox = null;
    function drawShade() {
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      if (shadeBox) sctx.clearRect(...shadeBox);
      const X0 = Math.round(quiet.x0 * dpr), Y0 = Math.round(quiet.y0 * dpr);
      const X1 = Math.round(quiet.w * dpr), Y1 = Math.round(quiet.h * dpr), F = Math.round(FALL * dpr);
      const bw = X1 - X0, bh = Y1 - Y0;
      const lin = (ax, ay, bx, by) => fadeStops(sctx.createLinearGradient(ax, ay, bx, by));
      const rad = (cx, cy) => fadeStops(sctx.createRadialGradient(cx, cy, 0, cx, cy, F));
      sctx.fillStyle = `rgba(${shadeRGB},${SHADE})`; sctx.fillRect(X0, Y0, bw, bh);
      sctx.fillStyle = lin(X1, 0, X1 + F, 0); sctx.fillRect(X1, Y0, F, bh);      // right
      sctx.fillStyle = lin(X0, 0, X0 - F, 0); sctx.fillRect(X0 - F, Y0, F, bh);  // left
      sctx.fillStyle = lin(0, Y1, 0, Y1 + F); sctx.fillRect(X0, Y1, bw, F);      // bottom
      sctx.fillStyle = lin(0, Y0, 0, Y0 - F); sctx.fillRect(X0, Y0 - F, bw, F);  // top
      sctx.fillStyle = rad(X0, Y0); sctx.fillRect(X0 - F, Y0 - F, F, F);         // corners
      sctx.fillStyle = rad(X1, Y0); sctx.fillRect(X1, Y0 - F, F, F);
      sctx.fillStyle = rad(X0, Y1); sctx.fillRect(X0 - F, Y1, F, F);
      sctx.fillStyle = rad(X1, Y1); sctx.fillRect(X1, Y1, F, F);
      shadeBox = [X0 - F - 2, Y0 - F - 2, bw + 2 * F + 4, bh + 2 * F + 4];
      shadeFor = { x0: quiet.x0, y0: quiet.y0, w: quiet.w, h: quiet.h };
    }

    function draw(t) {
      const keys = ["x0", "y0", "w", "h"];
      for (const k of keys) quiet[k] += ((quietTarget[k] || 0) - quiet[k]) * 0.12;
      if (!shadeFor || keys.some((k) => Math.abs(shadeFor[k] - quiet[k]) > 0.5)) drawShade();

      ctx.clearRect(0, 0, W, H);
      // exactly one screen pixel wide: browsers draw these "hairlines" about 3x faster than thicker lines
      ctx.lineWidth = 1 / dpr;
      ctx.lineJoin = "bevel";
      ctx.strokeStyle = `rgba(236,232,223,${LINE_ALPHA})`;
      ctx.fillStyle = bg;

      const amp = Math.max(0, p.amp);
      const press = Math.min(1, amp / PRESS_HEIGHT);
      const peakRow = (p.cy + amp * 0.7) / ROW;
      const cxMin = p.cx - SWELL_RADIUS * 2, cxMax = p.cx + SWELL_RADIUS * 2;

      for (let j = 0; j < rows; j++) {
        const by = j * ROW;
        const L = lines[j];
        const rowAmp = Math.min(1, Math.max(0.25, (by + 40) / 160));
        hs.fill(0);

        // idle mountains, each only over the few points it actually covers
        for (const pk of L.peaks) {
          const x0 = centre + band * pk.off;
          const breathe = Math.sin(t * pk.f + pk.ph);
          const h = PEAK_HEIGHT * rowAmp * pk.height * (1 + BREATHE * breathe);
          if (h < 0.5) continue;
          const halfW = pk.width * band * 2.4 * (1 + 0.05 * breathe);
          const iw = LUT_SCALE / halfW;
          const n0 = Math.max(0, Math.floor((x0 - LUT_MAX * halfW) / SAMPLE) + 1);
          const n1 = Math.min(pts - 1, Math.ceil((x0 + LUT_MAX * halfW) / SAMPLE) + 1);
          for (let n = n0; n <= n1; n++) {
            const k = (Math.abs(xs[n] - x0) * iw) | 0;
            if (k < LUT_N) hs[n] += h * PEAK_LUT[k] * env[n];
          }
        }

        // cursor: swell the mountains nearby, and raise its own peak
        const dr = (j - peakRow) / SPREAD;
        const rowW = dr * dr < 4 ? GAUSS_LUT[Math.min(LUT_N, (Math.abs(dr) * LUT_SCALE) | 0)] : 0;
        if (amp > 0.5 && rowW > 0.01) {
          const ch = amp * L.cH * rowW;
          const ccx = p.cx + L.cOff, halfW = p.width * L.cW, iw = LUT_SCALE / halfW;
          const gain = SWELL * press * rowW, giw = LUT_SCALE / SWELL_RADIUS;
          const n0 = Math.max(0, Math.floor(Math.min(cxMin, ccx - LUT_MAX * halfW) / SAMPLE));
          const n1 = Math.min(pts - 1, Math.ceil(Math.max(cxMax, ccx + LUT_MAX * halfW) / SAMPLE) + 1);
          for (let n = n0; n <= n1; n++) {
            const x = xs[n];
            if (gain > 0.01) {
              const k = (Math.abs(x - p.cx) * giw) | 0;
              if (k < LUT_N) hs[n] *= 1 + gain * GAUSS_LUT[k];
            }
            const k = (Math.abs(x - ccx) * iw) | 0;
            if (k < LUT_N) hs[n] += ch * CURSOR_LUT[k];
          }
        }

        // work out the line's points; note where it rises (only there can it hide the lines behind)
        const rough = L.rough;
        let top = by, r0 = -1, r1 = -1;
        for (let n = 0; n < pts; n++) {
          let y = by - Math.max(-ROUGH, hs[n] + rough[n] * roughAmp[n]);
          if (Math.abs(y - by) < FLAT) y = by; // sub-pixel wobble out at the faded edges: just draw it straight
          ys[n] = y;
          if (y < top) top = y;
          // the line behind sits 12 px up (at most ~9 px with its wobble), so only rises above that can cover it
          if (y < by - ROW + ROUGH + 0.5) { if (r0 < 0) r0 = n; r1 = n; }
        }
        if (top > H + 2 || by + 8 < 0) continue;

        // fill beneath the raised part in the page colour (hides the lines behind)
        if (r0 >= 0) {
          const a = Math.max(0, r0 - 1), b = Math.min(pts - 1, r1 + 1);
          ctx.beginPath();
          ctx.moveTo(xs[a], by + 8);
          for (let n = a; n <= b; n++) ctx.lineTo(xs[n], ys[n]);
          ctx.lineTo(xs[b], by + 8);
          ctx.closePath();
          ctx.fill();
        }

        // stroke the whole line; flat stretches become one straight segment instead of dozens
        ctx.beginPath();
        ctx.moveTo(xs[0], ys[0]);
        for (let n = 1; n < pts - 1; n++) {
          if (ys[n] === by && ys[n - 1] === by && ys[n + 1] === by) continue;
          ctx.lineTo(xs[n], ys[n]);
        }
        ctx.lineTo(xs[pts - 1], ys[pts - 1]);
        ctx.stroke();
      }
    }

    // ---------- loop ----------
    const state = {
      frames: 0, lastDrawMs: 0,
      setQuiet(q) { quietTarget = { ...q }; if (reduce) { Object.assign(quiet, q); draw(0); } },
      get pointer() { return { ...p }; },
      get cursorPeak() { return p.amp; },
      debugStep(n) { for (let k = 0; k < n; k++) step(); draw(performance.now() / 1000); },
      /** average draw time over n frames (for testing) */
      bench(n = 60) { const t0 = performance.now(); for (let k = 0; k < n; k++) draw(k / 60); return (performance.now() - t0) / n; }
    };
    let last = 0;
    function loop(ms) {
      const t = ms / 1000;
      if (!document.hidden) {
        update(Math.min(0.05, last ? t - last : 0));
        const t0 = performance.now();
        draw(t);
        state.lastDrawMs = performance.now() - t0;
        state.frames++;
      }
      last = t;
      requestAnimationFrame(loop);
    }

    resize();
    if (!reduce) requestAnimationFrame(loop);
    return state;
  }

  return { start };
})();
