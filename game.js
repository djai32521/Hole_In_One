/* 홀인원 미니골프 — 2D 탑다운 물리·렌더링·조준·시뮬레이션(캐디용) */
export const W = 800, H = 500, BALL_R = 6.5, CUP_R = 11, MAXV = 820;
const ROLL = 150, SAND = 520, REST = 0.78, BUMP = 1.05;

export function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }

/* 한 홀의 물리 상태 — 실제 플레이와 캐디 시뮬레이션이 같은 코드를 씀 */
export class Sim {
  constructor(hole) { this.h = hole; this.segs = hole.outline.map((p, i) => [p, hole.outline[(i + 1) % hole.outline.length]]); this.t = 0; }
  spinnerSeg(t) { const s = this.h.spinner; if (!s) return null; const a = t * s.speed, dx = Math.cos(a) * s.len, dy = Math.sin(a) * s.len; return [[s.x - dx, s.y - dy], [s.x + dx, s.y + dy]]; }
  // 공 하나를 dt만큼 진행. 반환: null | "cup" | "water"
  step(b, dt, t) {
    const h = this.h, sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) {
      const inSand = h.sand.some(([x, y, r]) => (b.x - x) ** 2 + (b.y - y) ** 2 < r * r);
      const dec = (inSand ? SAND : ROLL) * dt, k = Math.max(0, sp - dec) / sp; b.vx *= k; b.vy *= k;
      if (sp < 4) { b.vx = b.vy = 0; }
    }
    const px = b.x, py = b.y; b.x += b.vx * dt; b.y += b.vy * dt;
    // 벽(다각형 선분 + 회전 막대)
    const segs = this.spinnerSeg(t) ? [...this.segs, this.spinnerSeg(t)] : this.segs;
    for (const [[x1, y1], [x2, y2]] of segs) {
      const ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey; let u = ((b.x - x1) * ex + (b.y - y1) * ey) / L2; u = Math.max(0, Math.min(1, u));
      const cx = x1 + ex * u, cy = y1 + ey * u, dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
      if (d < BALL_R && d > 1e-6) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = cx + nx * BALL_R; b.y = cy + ny * BALL_R; if (vn < 0) { b.vx -= (1 + REST) * vn * nx; b.vy -= (1 + REST) * vn * ny; b.hits = (b.hits || 0) + 1; this.onHit?.(Math.abs(vn)); } }
    }
    if (!inside(h.outline, b.x, b.y)) { b.x = px; b.y = py; b.vx *= -0.5; b.vy *= -0.5; }
    for (const [x, y, r] of h.bumpers) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy), R = r + BALL_R; if (d < R && d > 1e-6) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = x + nx * R; b.y = y + ny * R; if (vn < 0) { b.vx -= (1 + BUMP) * vn * nx; b.vy -= (1 + BUMP) * vn * ny; this.onBump?.(); } } }
    for (const [x, y, r] of h.water) if ((b.x - x) ** 2 + (b.y - y) ** 2 < (r - 2) ** 2) return "water";
    // 홀컵: 느리면 들어가고, 빠르면 살짝 휘어 나감(립아웃)
    const [cx, cy] = h.cup, dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy), v = Math.hypot(b.vx, b.vy);
    if (d < CUP_R) { if (v < 330) return "cup"; b.vx += (dx / d) * 900 * dt; b.vy += (dy / d) * 900 * dt; }
    else if (d < CUP_R * 2.2 && v < 120) { b.vx += (dx / d) * 260 * dt; b.vy += (dy / d) * 260 * dt; }
    return null;
  }
  // 캐디용: 한 샷을 끝까지 돌려 결과 반환
  run(x, y, ang, pow, t0 = 0) {
    const b = { x, y, vx: Math.cos(ang) * pow * MAXV, vy: Math.sin(ang) * pow * MAXV }, dt = 1 / 120;
    for (let i = 0; i < 120 * 9; i++) { const r = this.step(b, dt, t0 + i * dt); if (r) return { result: r, x: b.x, y: b.y, d: r === "cup" ? 0 : 9999 }; if (!b.vx && !b.vy) break; }
    return { result: "stop", x: b.x, y: b.y, d: Math.hypot(b.x - this.h.cup[0], b.y - this.h.cup[1]) };
  }
  // 각도·세기 격자 탐색으로 좋은 샷 후보 찾기
  // 동기 버전(녹화·테스트용)
  planSync(x, y, t0 = 0) { const out = []; for (let a = 0; a < 360; a += 5) for (const p of [0.22, 0.32, 0.42, 0.55, 0.7, 0.85, 1]) { const r = this.run(x, y, (a * Math.PI) / 180, p, t0); out.push({ ang: a, pow: p, ...r, score: r.result === "cup" ? -1000 + p * 10 : r.result === "water" ? 5000 : r.d }); } return Sim.pick(out); }
  static pick(out) { out.sort((A, B) => A.score - B.score); const picks = []; for (const c of out) { if (picks.every((p) => Math.abs(((p.ang - c.ang + 540) % 360) - 180) > 20)) picks.push(c); if (picks.length === 3) break; } return picks; }
  async plan(x, y, t0 = 0, onProgress) {
    const out = [];
    for (let a = 0; a < 360; a += 5) {
      for (const p of [0.22, 0.32, 0.42, 0.55, 0.7, 0.85, 1]) { const r = this.run(x, y, (a * Math.PI) / 180, p, t0); out.push({ ang: a, pow: p, ...r, score: r.result === "cup" ? -1000 + p * 10 : r.result === "water" ? 5000 : r.d }); }
      if (a % 30 === 25) { onProgress?.(a / 360); await new Promise((r) => setTimeout(r, 0)); }
    }
    out.sort((A, B) => A.score - B.score);
    const picks = []; for (const c of out) { if (picks.every((p) => Math.abs(((p.ang - c.ang + 540) % 360) - 180) > 20)) picks.push(c); if (picks.length === 3) break; }
    return picks;
  }
}

/* ---------- 렌더링·입력 ---------- */
export class Course {
  constructor(canvas, hooks) {
    this.cv = canvas; this.g = canvas.getContext("2d"); this.hooks = hooks;
    this.ball = { x: 0, y: 0, vx: 0, vy: 0 }; this.aim = { ang: 0, pow: 0.5 }; this.time = 0; this.trail = []; this.parts = [];
    this.resize(); new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.bind(); this.last = performance.now();
    const loop = (t) => { const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.update(dt); this.draw(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  resize() { const r = this.cv.parentElement.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); this.cw = r.width || 800; this.ch = r.height || 500; this.cv.width = this.cw * dpr; this.cv.height = this.ch * dpr; this.dpr = dpr; this.sc = Math.min(this.cw / W, this.ch / H) * 0.96; this.ox = (this.cw - W * this.sc) / 2; this.oy = (this.ch - H * this.sc) / 2; }
  toCourse(px, py) { return [(px - this.ox) / this.sc, (py - this.oy) / this.sc]; }
  load(hole) {
    this.hole = hole; this.sim = new Sim(hole); this.sim.onHit = (v) => this.hooks.sfx?.("wall", v); this.sim.onBump = () => this.hooks.sfx?.("bump");
    Object.assign(this.ball, { x: hole.tee[0], y: hole.tee[1], vx: 0, vy: 0 }); this.state = "aim"; this.trail = []; this.guide = null; this.sunk = 0;
    const [cx, cy] = hole.cup; this.aim.ang = Math.atan2(cy - hole.tee[1], cx - hole.tee[0]); this.aim.pow = 0.5;
  }
  shoot() {
    if (this.state !== "aim") return false;
    const G = this.guide, sp = this.hole.spinner;
    // 캐디 라인 그대로 치면 회전 막대 위상을 계획 시점과 맞춘 순간에 발사(최대 반 바퀴 대기)
    if (G && sp && Math.abs(this.aim.ang - (G.ang * Math.PI) / 180) < 1e-3 && Math.abs(this.aim.pow - G.pow) < 1e-3) {
      const P = Math.PI / Math.abs(sp.speed); this.fireAt = G.t0 + Math.ceil((this.time - G.t0) / P) * P; this.state = "wait"; this.hooks.wait?.(); return true;
    }
    return this.fire(this.time);
  }
  fire(t) {
    const { ang, pow } = this.aim; this.ball.vx = Math.cos(ang) * pow * MAXV; this.ball.vy = Math.sin(ang) * pow * MAXV;
    this.lastSafe = { x: this.ball.x, y: this.ball.y }; this.state = "roll"; this.acc = 0; this.simT = t; this.trail = []; this.guide = null; this.hooks.shot?.(pow); return true;
  }
  update(dt) {
    this.time += dt; if (!this.hole) return;
    if (this.state === "wait" && this.time >= this.fireAt) { this.state = "aim"; this.fire(this.fireAt); this.acc = Math.max(0, this.time - this.fireAt - dt); }
    if (this.state === "roll") {
      this.acc = (this.acc || 0) + dt;
      while (this.acc >= 1 / 120) {
        this.acc -= 1 / 120;
        const r = this.sim.step(this.ball, 1 / 120, this.simT); this.simT += 1 / 120;
        if (r === "cup") { this.state = "sunk"; this.sunk = 0; Object.assign(this.ball, { x: this.hole.cup[0], y: this.hole.cup[1], vx: 0, vy: 0 }); this.burst(); this.hooks.cup?.(); return; }
        if (r === "water") { this.state = "splash"; this.splashT = 0.9; this.hooks.water?.(); this.ripple = { x: this.ball.x, y: this.ball.y, t: 0 }; return; }
      }
      if (this.time % 0.03 < dt) { this.trail.push([this.ball.x, this.ball.y]); if (this.trail.length > 40) this.trail.shift(); }
      if (!this.ball.vx && !this.ball.vy) { this.state = "aim"; const [cx, cy] = this.hole.cup; this.aim.ang = Math.atan2(cy - this.ball.y, cx - this.ball.x); this.hooks.stop?.(); }
    } else if (this.state === "splash") { this.splashT -= dt; if (this.splashT <= 0) { Object.assign(this.ball, { ...this.lastSafe, vx: 0, vy: 0 }); this.state = "aim"; this.hooks.stop?.(); } }
    else if (this.state === "sunk") this.sunk += dt;
    if (this.state === "aim") { const k = this.keys || {}; if (k.left) this.aim.ang -= 1.6 * dt; if (k.right) this.aim.ang += 1.6 * dt; if (k.up) this.aim.pow = Math.min(1, this.aim.pow + 0.6 * dt); if (k.down) this.aim.pow = Math.max(0.05, this.aim.pow - 0.6 * dt); }
    this.parts = this.parts.filter((p) => (p.t += dt) < p.life); this.parts.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; });
    if (this.ripple) this.ripple.t += dt;
  }
  burst() { const [x, y] = this.hole.cup; for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: 1 + Math.random() * 0.6, c: ["#f43f5e", "#facc15", "#22c55e", "#38bdf8", "#a855f7"][i % 5] }); } }
  bind() {
    const cv = this.cv; let drag = null;
    cv.addEventListener("pointerdown", (e) => { if (this.state !== "aim") return; const [x, y] = this.toCourse(e.offsetX, e.offsetY); drag = { x, y }; cv.setPointerCapture(e.pointerId); this.hooks.touch?.(); });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; const [x, y] = this.toCourse(e.offsetX, e.offsetY), dx = this.ball.x - x, dy = this.ball.y - y, d = Math.hypot(dx, dy); if (d > 6) { this.aim.ang = Math.atan2(dy, dx); this.aim.pow = Math.min(1, d / 220); } });
    const up = () => { if (drag && this.state === "aim" && this.aim.pow > 0.04) this.shoot(); drag = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => (drag = null));
  }
  draw() {
    const g = this.g, h = this.hole; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = "#1f3b2c"; g.fillRect(0, 0, this.cw, this.ch);
    // 배경 잔디 무늬
    g.fillStyle = "rgba(255,255,255,.03)"; for (let i = 0; i < this.cw; i += 40) g.fillRect(i, 0, 20, this.ch);
    if (!h) return;
    g.setTransform(this.dpr * this.sc, 0, 0, this.dpr * this.sc, this.dpr * this.ox, this.dpr * this.oy);
    const path = new Path2D(); h.outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath();
    g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = h.color; g.fill(path); g.restore();
    g.save(); g.clip(path);
    g.fillStyle = "rgba(255,255,255,.08)"; for (let i = -H; i < W + H; i += 36) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 18, 0); g.lineTo(i + 18 - H, H); g.lineTo(i - H, H); g.fill(); }
    for (const [x, y, r] of h.sand) { g.fillStyle = "#f1dca7"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "rgba(180,140,70,.25)"; for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(x + Math.cos(k * 2.4) * r * 0.6, y + Math.sin(k * 1.7) * r * 0.6, 1.5, 0, 7); g.fill(); } }
    for (const [x, y, r] of h.water) { const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, "#60a5fa"); gr.addColorStop(1, "#1d4ed8"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * (0.5 + 0.2 * Math.sin(this.time * 2)), 0, 7); g.stroke(); }
    g.strokeStyle = "rgba(30,41,59,.35)"; g.lineWidth = 4; g.lineCap = "round";
    for (const d of h.deco) { g.beginPath(); if (d[0] === "line") { g.moveTo(d[1], d[2]); g.lineTo(d[3], d[4]); } else if (d[0] === "arc") g.arc(d[1], d[2], d[3], d[4], d[5]); else { g.fillStyle = "rgba(30,41,59,.55)"; g.arc(d[1], d[2], d[3], 0, 7); g.fill(); continue; } g.stroke(); }
    g.restore();
    g.lineJoin = "round"; g.strokeStyle = "#7c4a1e"; g.lineWidth = 12; g.stroke(path); g.strokeStyle = "#b07a3f"; g.lineWidth = 6; g.stroke(path);
    for (const [x, y, r] of h.bumpers) { g.fillStyle = "#334155"; g.beginPath(); g.arc(x, y + 3, r, 0, 7); g.fill(); const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r); gr.addColorStop(0, "#fde68a"); gr.addColorStop(1, "#ea580c"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "#fff7"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.65, 0, 7); g.stroke(); }
    const sp = this.sim.spinnerSeg(this.time); if (sp) { g.strokeStyle = "#7c3aed"; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.moveTo(...sp[0]); g.lineTo(...sp[1]); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(h.spinner.x, h.spinner.y, 6, 0, 7); g.fill(); }
    // 티·홀컵·깃발
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(h.tee[0] - 14, h.tee[1] - 14, 28, 28);
    const [cx, cy] = h.cup; g.fillStyle = "#0f172a"; g.beginPath(); g.arc(cx, cy, CUP_R, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
    if (this.state !== "sunk" || this.sunk < 0.2) { g.strokeStyle = "#e5e7eb"; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 52); g.stroke(); const wv = Math.sin(this.time * 4) * 4; g.fillStyle = "#ef4444"; g.beginPath(); g.moveTo(cx, cy - 52); g.lineTo(cx + 30, cy - 44 + wv); g.lineTo(cx, cy - 36); g.fill(); }
    // 캐디 추천선
    if (this.guide && (this.state === "aim" || this.state === "wait")) { g.setLineDash([3, 7]); g.strokeStyle = "rgba(56,189,248,.95)"; g.lineWidth = 3; g.beginPath(); g.moveTo(this.ball.x, this.ball.y); this.guide.path.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); g.setLineDash([]); }
    // 조준선 + 파워
    if (this.state === "aim") {
      const { ang, pow } = this.aim, L = 40 + pow * 170, ex = this.ball.x + Math.cos(ang) * L, ey = this.ball.y + Math.sin(ang) * L;
      g.setLineDash([10, 8]); g.lineDashOffset = -this.time * 30; g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 3; g.beginPath(); g.moveTo(this.ball.x, this.ball.y); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]);
      g.fillStyle = `hsl(${120 - pow * 120},90%,55%)`; g.beginPath(); g.moveTo(ex + Math.cos(ang) * 12, ey + Math.sin(ang) * 12); g.lineTo(ex + Math.cos(ang + 2.5) * 10, ey + Math.sin(ang + 2.5) * 10); g.lineTo(ex + Math.cos(ang - 2.5) * 10, ey + Math.sin(ang - 2.5) * 10); g.fill();
    }
    // 궤적 + 공
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 4; g.beginPath(); this.trail.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    if (this.ripple && this.ripple.t < 1) { g.strokeStyle = `rgba(255,255,255,${1 - this.ripple.t})`; g.lineWidth = 3; g.beginPath(); g.arc(this.ripple.x, this.ripple.y, 6 + this.ripple.t * 30, 0, 7); g.stroke(); }
    if (this.state !== "splash" && !(this.state === "sunk" && this.sunk > 0.25)) {
      const s = this.state === "sunk" ? 1 - this.sunk * 3 : 1;
      g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(this.ball.x + 2, this.ball.y + 3, BALL_R * s, BALL_R * 0.8 * s, 0, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(this.ball.x, this.ball.y, BALL_R * s, 0, 7); g.fill(); g.strokeStyle = "#cbd5e1"; g.lineWidth = 1; g.stroke();
    }
    for (const p of this.parts) { g.fillStyle = p.c; g.globalAlpha = 1 - p.t / p.life; g.fillRect(p.x - 3, p.y - 3, 6, 6); } g.globalAlpha = 1;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.state === "aim") { const x = this.cw - 26, y0 = this.ch - 30, hgt = Math.min(160, this.ch * 0.4); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(x - 8, y0 - hgt, 16, hgt); g.fillStyle = `hsl(${120 - this.aim.pow * 120},90%,55%)`; g.fillRect(x - 8, y0 - hgt * this.aim.pow, 16, hgt * this.aim.pow); }
  }
  setGuide(c, t0 = this.time) { if (!c) { this.guide = null; return; } const sim = new Sim(this.hole), b = { x: this.ball.x, y: this.ball.y, vx: Math.cos((c.ang * Math.PI) / 180) * c.pow * MAXV, vy: Math.sin((c.ang * Math.PI) / 180) * c.pow * MAXV }, path = []; for (let i = 0; i < 120 * 6; i++) { const r = sim.step(b, 1 / 120, t0 + i / 120); if (i % 4 === 0) path.push([b.x, b.y]); if (r || (!b.vx && !b.vy)) { path.push([b.x, b.y]); break; } } this.guide = { path, t0, ang: c.ang, pow: c.pow }; }
}
