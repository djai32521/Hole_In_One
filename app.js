/* 홀인원 미니골프 — 라운드 진행, 스코어카드, Gemini 캐디(시뮬레이션 후보 → 선택·설명), 라운드 총평
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다(BYOK, 키는 localStorage에만). */
import { Course, Sim } from "./game.js";
import { HOLES } from "./holes.js";
import { CADDIE, DEMO_TIPS, DEMO_RECAP } from "./data.js";

const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const MODELS = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"];
const Q = new URLSearchParams(location.search);
const DEMO = Q.has("demo");
const MAX_STROKES = 8, CADDIE_PER_ROUND = 3;
const state = {
  lang: Q.get("lang") || localStorage.getItem("hio.lang") || "ko",
  key: localStorage.getItem("hio.key") || "", model: localStorage.getItem("hio.model") || "gemini-4-neon",
  hole: 0, strokes: [], cur: 0, water: 0, caddieLeft: CADDIE_PER_ROUND, tip: null, busy: false, recap: null, over: false,
  best: +localStorage.getItem("hio.best") || 0,
};
const t = (k) => I18N[state.lang][k] ?? k;
const L = (o) => (o == null ? "" : typeof o === "string" ? o : o[state.lang] ?? o.ko);
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function toast(m) { const el = $("#toast"); el.textContent = m; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2600); }

/* ---------- 효과음 ---------- */
const sfx = { muted: localStorage.getItem("hio.mute") === "1", ctx: null,
  tone(f, d = 0.1, type = "sine", vol = 0.14, slide = 0) { if (this.muted) return; try { this.ctx ||= new AudioContext(); } catch { return; } const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, c.currentTime); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, c.currentTime + d); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + d); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + d); },
  play(kind, v = 0) { if (kind === "putt") this.tone(260, 0.08, "triangle", 0.2, 0.5); else if (kind === "wall") v > 60 && this.tone(140 + Math.min(v, 400) * 0.3, 0.05, "square", 0.05); else if (kind === "bump") this.tone(520, 0.12, "sine", 0.14, 1.6); else if (kind === "cup") { this.tone(330, 0.07, "triangle", 0.2); setTimeout(() => this.tone(220, 0.1, "triangle", 0.18), 70); } else if (kind === "water") this.tone(600, 0.4, "sine", 0.12, 0.2); else if (kind === "fan") [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, "square", 0.09), i * 100)); },
};

/* ---------- Gemini ---------- */
async function gemini(text, schema, temperature = 0.9) {
  const body = { contents: [{ role: "user", parts: [{ text }] }], generationConfig: { temperature, responseMimeType: "application/json", responseSchema: schema } };
  const r = await fetch(API + encodeURIComponent(state.model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": state.key }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  return JSON.parse(j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "{}");
}
const S = (d) => ({ type: "STRING", description: d });
const TIP_SCHEMA = { type: "OBJECT", properties: { choice: { type: "INTEGER", description: "고른 후보 번호(0부터)" }, advice: S("캐디의 조언 2문장 이내, 앵무새 캐디 말투, 홀 캐릭터를 활용한 말장난 한 번"), confidence: { type: "INTEGER", description: "성공 자신감 0~100" } }, required: ["choice", "advice", "confidence"] };
const RECAP_SCHEMA = { type: "OBJECT", properties: { title: S("플레이어 칭호"), comment: S("라운드 총평 2~3문장"), tip: S("다음 라운드를 위한 구체적인 팁 한 문장") }, required: ["title", "comment", "tip"] };

/* ---------- 코스 ---------- */
const course = new Course($("#course"), {
  sfx: (k, v) => sfx.play(k, v),
  wait: () => say(t("timing"), 0),
  shot: () => { state.cur++; state.tip = null; say(""); sfx.play("putt"); render(); },
  cup: () => { sfx.play("cup"); holeDone(); },
  water: () => { state.cur++; state.water++; sfx.play("water"); banner(t("splash")); render(); },
  stop: () => { if (state.cur >= MAX_STROKES) { banner(t("pickup")); holeDone(true); } render(); },
});
function loadHole(i) {
  state.hole = i; state.cur = 0; state.tip = null; course.load(HOLES[i]); course.setGuide(null);
  banner(`${HOLES[i].emoji} ${t("hole")} ${i + 1} · ${L(HOLES[i].name)}`, `${t("par")} ${HOLES[i].par}`, 1800);
  say(DEMO ? L(DEMO_TIPS[HOLES[i].id]) : "");
  render();
}
function holeDone(pickup = false) {
  const h = HOLES[state.hole], n = state.cur; state.strokes[state.hole] = n;
  const d = n - h.par;
  const word = n === 1 ? t("ace") : d <= -2 ? t("eagle") : d === -1 ? t("birdie") : d === 0 ? t("parW") : d === 1 ? t("bogey") : t("dbl");
  if (!pickup) { banner(word, `${n} ${t("strokes")}`, 2400); if (d < 0) sfx.play("fan"); }
  if (state.strokes.filter((x) => x != null).length === HOLES.length) finishRound();
  render();
}
function nextHole() { if (state.strokes[state.hole] == null || state.hole >= HOLES.length - 1) return; loadHole(state.hole + 1); }
function newRound() { Object.assign(state, { strokes: [], water: 0, caddieLeft: CADDIE_PER_ROUND, recap: null, over: false }); loadHole(0); }

/* ---------- 캐디 ---------- */
function describe(c) { const dir = t("dirs")[Math.round((((c.ang % 360) + 360) % 360) / 45) % 8]; return { angle: c.ang, direction: dir, power: Math.round(c.pow * 100), result: c.result, leaveDist: Math.round(c.d) }; }
async function askCaddie() {
  if (state.busy || course.state !== "aim" || state.over) return;
  if (state.caddieLeft <= 0) return toast(t("noChance"));
  state.busy = true; state.caddieLeft--; render(); say(t("computing"), 0);
  const h = HOLES[state.hole], b = course.ball, sim = new Sim(h);
  const t0 = course.time, cands = await sim.plan(b.x, b.y, t0, (p) => say(`${t("computing")} ${Math.round(p * 100)}%`, 0));
  let tip;
  try {
    if (state.key) {
      say(t("asking"), 0);
      const r = await gemini(`당신은 미니골프 캐디 '${CADDIE.name}'(앵무새)입니다. ${t("lang")}로 답하세요.
지금 홀: ${h.name.en}(${h.name.ko}) 모양, 파 ${h.par}, 현재 ${state.cur}타째.
물리 시뮬레이션으로 찾은 샷 후보(JSON, angle은 화면 기준 도·0=오른쪽·시계방향, power는 %, result cup=홀인, stop=멈춤(leaveDist=홀컵까지 남은 거리), water=물):
${JSON.stringify(cands.map(describe))}
가장 좋은 후보 하나를 고르고, 왜 그 라인인지 홀 모양(캐릭터)을 활용해 재미있게 조언하세요.`, TIP_SCHEMA, 0.8);
      const c = cands[Math.max(0, Math.min(cands.length - 1, r.choice | 0))];
      tip = { c, advice: r.advice, conf: r.confidence, src: "ai" };
    } else {
      const c = cands[0];
      tip = { c, advice: DEMO ? L(DEMO_TIPS[h.id]) : simAdvice(c), conf: c.result === "cup" ? 85 : 55, src: DEMO ? "demo" : "sim" };
    }
  } catch (e) { toast(`${t("fail")}: ${e.message}`); const c = cands[0]; tip = { c, advice: simAdvice(c), conf: 50, src: "sim" }; }
  state.tip = tip; state.busy = false; course.setGuide(tip.c, t0); course.aim.ang = (tip.c.ang * Math.PI) / 180; course.aim.pow = tip.c.pow;
  say(tip.advice, 12000); render();
}
function simAdvice(c) { const d = describe(c); return state.lang === "ko" ? `${d.direction}쪽 ${d.angle}°, 세기 ${d.power}%로 치면 ${c.result === "cup" ? "홀컵에 들어가요!" : `홀컵 ${d.leaveDist}만큼 앞에 멈춰요.`}` : `${d.direction} at ${d.angle}°, ${d.power}% power — ${c.result === "cup" ? "it drops!" : `stops ${d.leaveDist} short.`}`; }

/* ---------- 라운드 총평 ---------- */
async function finishRound() {
  state.over = true;
  const total = state.strokes.reduce((a, b) => a + b, 0), par = HOLES.reduce((a, h) => a + h.par, 0), toPar = total - par;
  if (!state.best || total < state.best) { state.best = total; localStorage.setItem("hio.best", total); }
  const bestHole = HOLES.reduce((bi, h, i) => (state.strokes[i] - h.par < state.strokes[bi] - HOLES[bi].par ? i : bi), 0);
  const v = { strokes: total, toPar, aces: state.strokes.filter((x) => x === 1).length, water: state.water, best: L(HOLES[bestHole].name) };
  setTimeout(() => banner(t("roundOver"), `${total} (${toPar > 0 ? "+" : ""}${toPar})`, 3000), 2500);
  if (!state.key) { state.recap = { ...DEMO_RECAP[state.lang](v), src: "demo" }; render(); return; }
  state.recap = { loading: true }; render();
  try { const r = await gemini(`당신은 미니골프 캐디 '${CADDIE.name}'(앵무새)입니다. ${t("lang")}로 9홀 스코어카드를 평가하세요. 홀별 기록(JSON): ${JSON.stringify(HOLES.map((h, i) => ({ hole: h.name.en, par: h.par, strokes: state.strokes[i] })))}. 물에 빠진 횟수 ${state.water}.`, RECAP_SCHEMA); state.recap = { ...r, src: "ai" }; }
  catch (e) { state.recap = { title: t("fail"), comment: e.message, tip: "", src: "ai" }; }
  render();
}

/* ---------- 화면 ---------- */
let bannerT;
function banner(text, sub = "", ms = 1800) { const b = $("#banner"); b.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}`; b.classList.add("on"); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove("on"), ms); }
let sayT;
function say(line, ms = 7000) { const el = $("#say"); el.querySelector("p").textContent = line || ""; el.classList.toggle("on", !!line); clearTimeout(sayT); if (line && ms) sayT = setTimeout(() => el.classList.remove("on"), ms); }
function render() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  $("#langBtn").textContent = state.lang === "ko" ? "EN" : "한국어"; $("#muteBtn").textContent = sfx.muted ? "🔇" : "🔊"; $("#demoBar").hidden = !DEMO;
  const h = HOLES[state.hole], played = state.strokes.filter((x) => x != null), total = played.reduce((a, b) => a + b, 0), parSoFar = HOLES.reduce((a, hh, i) => a + (state.strokes[i] != null ? hh.par : 0), 0);
  $("#hud").innerHTML = `<div class="hb"><span>${t("hole")}</span><b>${h.emoji} ${state.hole + 1}/9</b></div><div class="hb"><span>${t("par")}</span><b>${h.par}</b></div><div class="hb"><span>${t("strokes")}</span><b>${state.cur}</b></div><div class="hb"><span>${t("toPar")}</span><b>${played.length ? (total - parSoFar > 0 ? "+" : "") + (total - parSoFar) : "E"}</b></div>`;
  $("#holeName").textContent = `${h.emoji} ${L(h.name)}`;
  const done = state.strokes[state.hole] != null;
  $("#nextBtn").hidden = !done || state.hole >= HOLES.length - 1; $("#shootBtn").hidden = done;
  $("#caddieBtn").disabled = state.busy || done || state.caddieLeft <= 0; $("#caddieLeft").textContent = "🦜".repeat(state.caddieLeft) || "—";
  const tp = state.tip;
  $("#tip").innerHTML = tp ? `<div class="tipcard"><span class="tag ${tp.src}">${tp.src === "ai" ? t("aiTag") : tp.src === "demo" ? t("demoTag") : t("simTag")}</span><p>${esc(tp.advice)}</p><div class="meta"><span>${t("power")} <b>${Math.round(tp.c.pow * 100)}%</b></span><span>${tp.c.ang}°</span><span>${tp.c.result === "cup" ? "⛳ " + t("outcome").cup : `${t("outcome").stop} ${Math.round(tp.c.d)}`}</span><span class="conf" style="--c:${tp.conf}%">${tp.conf}%</span></div></div>` : `<p class="muted small">${t("caddieHelp")}</p>`;
  // 스코어카드
  const cells = (f) => HOLES.map((hh, i) => `<td class="${i === state.hole ? "cur" : ""}">${f(hh, i)}</td>`).join("");
  const sc = (hh, i) => { const s = state.strokes[i]; if (s == null) return ""; const d = s - hh.par; return `<span class="s ${s === 1 ? "ace" : d < 0 ? "under" : d > 0 ? "over" : ""}">${s}</span>`; };
  $("#card").innerHTML = `<table><tr><th>${t("hole")}</th>${cells((hh, i) => `${hh.emoji}<small>${i + 1}</small>`)}<th>${t("total")}</th></tr><tr><th>${t("par")}</th>${cells((hh) => hh.par)}<th>${HOLES.reduce((a, hh) => a + hh.par, 0)}</th></tr><tr><th>${t("strokes")}</th>${cells(sc)}<th><b>${played.length ? total : ""}</b></th></tr></table>`;
  const rc = state.recap;
  $("#recap").innerHTML = !rc ? `<p class="muted small">${t("recapEmpty")}</p>` : rc.loading ? `<p class="muted">${t("recapLoading")}</p>` : `<b class="rt"><span class="tag ${rc.src}">${rc.src === "ai" ? t("aiTag") : t("demoTag")}</span> 🏆 ${esc(rc.title)}</b><p>${esc(rc.comment)}</p>${rc.tip ? `<p class="tipline">💡 ${esc(rc.tip)}</p>` : ""}`;
  $("#best").textContent = state.best ? `${t("best")}: ${state.best}` : "";
}

/* ---------- 이벤트 ---------- */
function openKey() { $("#keyIn").value = state.key; const known = MODELS.includes(state.model); $("#modelSel").value = known ? state.model : "custom"; $("#modelIn").hidden = known; $("#modelIn").value = known ? "" : state.model; $("#keyDlg").showModal(); }
$("#modelSel").onchange = (e) => { $("#modelIn").hidden = e.target.value !== "custom"; };
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => { state.key = $("#keyIn").value.trim(); const sel = $("#modelSel").value; state.model = sel === "custom" ? ($("#modelIn").value.trim() || "gemini-4-neon") : sel; localStorage.setItem("hio.key", state.key); localStorage.setItem("hio.model", state.model); toast(t("saved")); };
$("#langBtn").onclick = () => { state.lang = state.lang === "ko" ? "en" : "ko"; localStorage.setItem("hio.lang", state.lang); render(); };
$("#muteBtn").onclick = () => { sfx.muted = !sfx.muted; localStorage.setItem("hio.mute", sfx.muted ? "1" : "0"); render(); };
$("#caddieBtn").onclick = askCaddie; $("#shootBtn").onclick = () => course.shoot(); $("#nextBtn").onclick = nextHole; $("#restartBtn").onclick = newRound;
const KEYMAP = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down" };
course.keys = {};
addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea,select") || $("#keyDlg").open) return;
  if (KEYMAP[e.code]) { course.keys[KEYMAP[e.code]] = true; course.guide = null; e.preventDefault(); }
  if (e.code === "Space") { e.preventDefault(); course.shoot(); }
  if (e.code === "KeyN" || e.code === "Enter") nextHole();
  if (e.code === "KeyC") askCaddie();
});
addEventListener("keyup", (e) => { if (KEYMAP[e.code]) course.keys[KEYMAP[e.code]] = false; });

/* ---------- 시작 ---------- */
window.__hio = { course, state, HOLES, loadHole, askCaddie, nextHole, newRound, shoot: (ang, pow) => { if (ang != null) { course.aim.ang = (ang * Math.PI) / 180; course.aim.pow = pow; } return course.shoot(); }, plan: () => new Sim(HOLES[state.hole]).plan(course.ball.x, course.ball.y, course.time), planSync: () => new Sim(HOLES[state.hole]).planSync(course.ball.x, course.ball.y, course.time), render }; // 디버그·녹화용
newRound();
