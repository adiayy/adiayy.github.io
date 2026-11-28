// Toy event display in the transverse (r–phi) plane.
// A charged particle in a uniform solenoid field moves on a circle through the
// origin with radius R_c = pT / (qB). Distance from the beamline after turning
// through angle theta is |p| = 2 R_c sin(theta / 2), so the track exits the
// tracker (radius r_T) at theta = 2 asin(r_T / 2R_c); if r_T > 2R_c it loops.
(() => {
  const canvas = document.getElementById("event");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const btn = document.getElementById("new-event");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const C = {
    layer: "#1f2a40", band: "#26324a", muon: "#2c3a57",
    track: "124,198,217", ecal: "242,181,68", hcal: "127,150,240", vertex: "#e4e7ee",
  };
  // Radii as fractions of the outer radius
  const TRACKER = [0.06, 0.1, 0.15, 0.22, 0.29, 0.36, 0.43];
  const R_T = 0.43, ECAL = [0.47, 0.57], HCAL = [0.6, 0.78], MUON = [0.84, 0.91, 0.98];
  const K = 0.42; // curvature radius per unit pT (sets the "field strength")
  const DURATION = 1500;

  const rand = (a, b) => a + Math.random() * (b - a);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const charge = () => (Math.random() < 0.5 ? -1 : 1);

  function makeEvent() {
    const tracks = [], towers = [];
    // Two roughly back-to-back pairs of jets, like H -> bb twice
    const a = rand(0, 2 * Math.PI), b = a + rand(1.1, 2.0);
    const jets = [a, a + Math.PI + 0.3 * gauss(), b, b + Math.PI + 0.3 * gauss()];
    for (const phi of jets) {
      const E = rand(0.55, 1);
      const n = Math.round(rand(6, 12));
      for (let i = 0; i < n; i++) tracks.push({ phi: phi + 0.11 * gauss(), pt: rand(1.1, 6) * E, q: charge() });
      const nt = Math.round(rand(3, 6));
      for (let i = 0; i < nt; i++) {
        const d = 0.09 * gauss();
        const w = Math.exp(-Math.abs(d) * 9);
        towers.push({ phi: phi + d, e: E * rand(0.45, 1) * w, layer: ECAL });
        towers.push({ phi: phi + d + 0.03 * gauss(), e: E * rand(0.3, 0.9) * w, layer: HCAL });
      }
    }
    // Soft underlying event: low-pT tracks, some of which curl up
    const ns = Math.round(rand(14, 24));
    for (let i = 0; i < ns; i++) tracks.push({ phi: rand(0, 2 * Math.PI), pt: rand(0.2, 1), q: charge(), soft: true });
    for (const t of tracks) {
      const rc = K * t.pt;
      t.rc = rc;
      t.thMax = R_T < 2 * rc ? 2 * Math.asin(R_T / (2 * rc)) : 1.5 * Math.PI;
    }
    return { tracks, towers };
  }

  let ev = makeEvent(), size = 0, dpr = 1, raf = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = canvas.clientWidth;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
  }

  function drawDetector(R) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.layer;
    for (const r of TRACKER) { ctx.beginPath(); ctx.arc(0, 0, r * R, 0, 2 * Math.PI); ctx.stroke(); }
    for (const [r0, r1] of [ECAL, HCAL]) {
      ctx.strokeStyle = C.band;
      ctx.beginPath(); ctx.arc(0, 0, r0 * R, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r1 * R, 0, 2 * Math.PI); ctx.stroke();
    }
    // Segmented muon stations
    ctx.strokeStyle = C.muon;
    ctx.lineWidth = 3;
    for (const r of MUON) {
      for (let k = 0; k < 12; k++) {
        const s = (k * Math.PI) / 6 + 0.04, e = ((k + 1) * Math.PI) / 6 - 0.04;
        ctx.beginPath(); ctx.arc(0, 0, r * R, s, e); ctx.stroke();
      }
    }
  }

  function drawTrack(t, R, frac) {
    const th = t.thMax * frac;
    const steps = Math.max(8, Math.ceil(th * 30));
    const rc = t.rc * R;
    // centre of curvature, perpendicular to the initial direction
    const cx = -t.q * rc * Math.sin(t.phi), cy = t.q * rc * Math.cos(t.phi);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 1; i <= steps; i++) {
      const p = t.phi + t.q * th * (i / steps);
      ctx.lineTo(cx + t.q * rc * Math.sin(p), cy - t.q * rc * Math.cos(p));
    }
    ctx.strokeStyle = `rgba(${C.track},${t.soft ? 0.45 : 0.9})`;
    ctx.lineWidth = t.soft ? 0.8 : 1.3;
    ctx.stroke();
  }

  function drawTower(tw, R, alpha) {
    const [r0, r1] = tw.layer;
    const len = (r1 - r0) * Math.min(1, tw.e * 1.4);
    const half = 0.028;
    ctx.beginPath();
    ctx.arc(0, 0, r0 * R, tw.phi - half, tw.phi + half);
    ctx.arc(0, 0, (r0 + len) * R, tw.phi + half, tw.phi - half, true);
    ctx.closePath();
    ctx.fillStyle = `rgba(${tw.layer === ECAL ? C.ecal : C.hcal},${0.8 * alpha})`;
    ctx.fill();
  }

  function render(progress) {
    const R = (size / 2) * 0.97;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);
    drawDetector(R);
    const trackFrac = Math.min(1, progress / 0.7);
    const towerAlpha = Math.max(0, (progress - 0.55) / 0.45);
    if (towerAlpha > 0) for (const tw of ev.towers) drawTower(tw, R, towerAlpha);
    for (const t of ev.tracks) drawTrack(t, R, trackFrac);
    ctx.fillStyle = C.vertex;
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 2 * Math.PI); ctx.fill();
  }

  function play() {
    cancelAnimationFrame(raf);
    if (reduce) { render(1); return; }
    const t0 = performance.now();
    const step = (now) => {
      const x = Math.min(1, (now - t0) / DURATION);
      render(1 - Math.pow(1 - x, 3)); // ease-out
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function newEvent() { ev = makeEvent(); play(); }

  resize();
  play();
  new ResizeObserver(() => {
    if (canvas.clientWidth === size) return;
    resize();
    render(1);
  }).observe(canvas);
  canvas.addEventListener("click", newEvent);
  btn && btn.addEventListener("click", newEvent);
})();
