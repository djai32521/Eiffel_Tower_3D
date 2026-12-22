/* 에펠탑 3D — Google AI Studio(Gemini API) + Three.js 인터랙티브 탐험
 * 서버 없이 브라우저에서 Gemini REST API를 직접 호출합니다. */
import { I18N, DEMO_AI } from "./i18n.js";

const $ = (s) => document.querySelector(s);
const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const qs = new URLSearchParams(location.search);
const DEMO = qs.has("demo");
if (qs.get("lang")) localStorage.setItem("et3.lang", qs.get("lang") === "en" ? "en" : "ko");
const SPOT_IDS = ["foundation", "arch", "floor1", "elevator", "floor2", "lattice", "top", "antenna"];

const st = {
  lang: localStorage.getItem("et3.lang") || "ko",
  key: localStorage.getItem("et3.key") || "",
  model: localStorage.getItem("et3.model") || "gemini-2.5-flash",
  spot: null, tour: null, tourIdx: 0, lastAnswer: null,
};
const t = (k) => I18N[st.lang][k] ?? k;
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove("on"), 2600); }

/* ---------- Gemini ---------- */
async function gemini(prompt, schema, temperature = 0.5) {
  if (!st.key) throw new Error(t("needKey"));
  const body = { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature } };
  if (schema) Object.assign(body.generationConfig, { responseMimeType: "application/json", responseSchema: schema });
  const r = await fetch(API + encodeURIComponent(st.model) + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": st.key },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || r.statusText);
  const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return schema ? JSON.parse(text) : text;
}

const ANSWER_SCHEMA = {
  type: "OBJECT",
  properties: {
    answer: { type: "STRING", description: "질문에 대한 3~5문장 답변" },
    focus: { type: "STRING", enum: [...SPOT_IDS, "overview"], description: "답변과 가장 관련 있는 탑의 위치(카메라가 이동함)" },
    followups: { type: "ARRAY", items: { type: "STRING" }, description: "이어서 물어볼 만한 짧은 질문 3개" },
  },
  required: ["answer", "focus", "followups"],
};
const TOUR_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    stops: { type: "ARRAY", items: { type: "OBJECT", properties: { id: { type: "STRING", enum: SPOT_IDS }, narration: { type: "STRING", description: "2~3문장 해설" } }, required: ["id", "narration"] } },
  },
  required: ["title", "stops"],
};
// 답변의 근거가 되는 사실 자료 (환각 방지용)
const factSheet = () => SPOT_IDS.map((id) => { const s = I18N.ko.spots[id]; return `[${id}] ${s.t} (${s.h}): ${s.b} / ${s.f.join(" / ")}`; }).join("\n")
  + "\n[history] " + I18N.ko.timeline.map((x) => `${x[2]} ${x[3]}`).join(" / ");

async function ask(q, sampleIdx) {
  q = (q || "").trim(); if (!q) return;
  const box = $("#answer"); box.hidden = false;
  if (DEMO || !st.key) {
    if (sampleIdx == null) {
      if (!DEMO) { toast(t("needKey")); openKey(); box.hidden = true; return; }
      box.innerHTML = `<div class="note">${esc(t("demoAsk"))}</div>`; return;
    }
    box.innerHTML = esc(t("thinking"));
    await new Promise((r) => setTimeout(r, 700));
    return showAnswer(DEMO_AI[st.lang].answers[sampleIdx], q, true);
  }
  box.innerHTML = esc(t("thinking")); $("#askBtn").disabled = true;
  try {
    const r = await gemini(`당신은 파리 에펠탑의 친절한 전문 가이드입니다. 사용자는 3D 모델을 보며 질문하고 있습니다.
아래 사실 자료를 우선 근거로 삼아 ${st.lang === "ko" ? "한국어" : "English"}로 3~5문장 답하세요. 자료에 없고 확실하지 않은 숫자·날짜는 지어내지 말고 "정확한 수치는 확인이 필요하다"고 말하세요.
focus에는 답변과 가장 관련 있는 위치 id를 넣으세요(카메라가 그곳으로 날아갑니다). followups는 짧은 질문 3개.
현재 보고 있는 위치: ${st.spot || "overview"}
사실 자료:
${factSheet()}

질문: ${q}`, ANSWER_SCHEMA, 0.4);
    showAnswer(r, q, false);
  } catch (e) { box.textContent = e.message; }
  finally { $("#askBtn").disabled = false; }
}
function showAnswer(r, q, demo) {
  st.lastAnswer = { r, q, demo };
  const box = $("#answer");
  box.innerHTML = `<b>Q. ${esc(q)}</b><div>${esc(r.answer)}</div>${demo ? `<div class="note">${esc(t("demoNote"))}</div>` : ""}
    <h4>${esc(t("follow"))}</h4><div class="chips">${(r.followups || []).slice(0, 3).map((f) => `<button>${esc(f)}</button>`).join("")}</div>`;
  box.querySelectorAll(".chips button").forEach((b) => (b.onclick = () => { $("#askIn").value = b.textContent; ask(b.textContent); }));
  if (r.focus && r.focus !== "overview" && SPOT_IDS.includes(r.focus)) select(r.focus);
  box.scrollIntoView({ block: "nearest" });
}

async function makeTour() {
  const s = $("#tourStatus");
  if (DEMO || !st.key) {
    if (!DEMO) { toast(t("needKey")); openKey(); return; }
    s.textContent = t("tourMaking"); await new Promise((r) => setTimeout(r, 800));
    s.textContent = t("demoNote"); return startTour(DEMO_AI[st.lang].tour);
  }
  s.textContent = t("tourMaking"); $("#tourBtn").disabled = true;
  try {
    const r = await gemini(`에펠탑 3D 모델 안에서 진행할 맞춤 가이드 투어를 설계하세요. 관람자 요청: "${$("#tourIn").value.trim() || "처음 방문하는 일반 관람객"}".
사용 가능한 위치 id: ${SPOT_IDS.join(", ")}. 요청에 맞게 4~6곳을 골라 관람 순서대로 배열하고, 각 위치마다 관람자의 눈높이에 맞춘 2~3문장 해설을 ${st.lang === "ko" ? "한국어" : "English"}로 쓰세요.
아래 사실 자료만 근거로 하고, 숫자를 지어내지 마세요.
${factSheet()}`, TOUR_SCHEMA, 0.7);
    r.stops = (r.stops || []).filter((x) => SPOT_IDS.includes(x.id));
    if (!r.stops.length) throw new Error("empty tour");
    s.textContent = ""; startTour(r);
  } catch (e) { s.textContent = e.message; }
  finally { $("#tourBtn").disabled = false; }
}
function startTour(tour) { st.tour = tour; st.tourIdx = 0; $("#tour").hidden = false; showStop(); $("#tour").scrollIntoView({ block: "nearest" }); }
function showStop() {
  const { tour } = st; if (!tour) return;
  const stop = tour.stops[st.tourIdx];
  $("#tourName").textContent = tour.title;
  $("#tourIdx").textContent = t("stopLabel")(st.tourIdx + 1, tour.stops.length);
  $("#tourText").textContent = stop.narration;
  $("#tPrev").disabled = st.tourIdx === 0;
  $("#tNext").disabled = st.tourIdx === tour.stops.length - 1;
  select(stop.id);
  if ($("#speakChk").checked && "speechSynthesis" in window) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(stop.narration); u.lang = st.lang === "ko" ? "ko-KR" : "en-US"; speechSynthesis.speak(u);
  }
}
$("#tPrev").onclick = () => { st.tourIdx = Math.max(0, st.tourIdx - 1); showStop(); };
$("#tNext").onclick = () => { st.tourIdx = Math.min(st.tour.stops.length - 1, st.tourIdx + 1); showStop(); };
$("#tStop").onclick = () => { st.tour = null; $("#tour").hidden = true; window.speechSynthesis?.cancel(); };

/* ---------- 지점 선택 / 핀 ---------- */
let T3 = null, HOT = null, OVER = null;
function select(id) {
  st.spot = id;
  renderInfo();
  document.querySelectorAll(".pin").forEach((p) => p.classList.toggle("on", p.dataset.id === id));
  if (T3 && HOT[id]) { T3.stopRide(); $("#altBox").hidden = true; T3.flyTo(HOT[id].cam, HOT[id].target); }
}
function renderInfo() {
  const L = I18N[st.lang];
  if (!st.spot) {
    $("#infoNum").textContent = "i"; $("#infoTitle").textContent = L.appName; $("#infoH").textContent = "Paris · 1889";
    $("#infoBody").textContent = L.timeline[4][3]; $("#infoFacts").innerHTML = L.timeline.map((x) => `<li><b>${esc(x[2])}</b> ${esc(x[3])}</li>`).join("");
    return;
  }
  const s = L.spots[st.spot];
  $("#infoNum").textContent = SPOT_IDS.indexOf(st.spot) + 1;
  $("#infoTitle").textContent = s.t; $("#infoH").textContent = s.h; $("#infoBody").textContent = s.b;
  $("#infoFacts").innerHTML = s.f.map((f) => `<li>${esc(f)}</li>`).join("");
}
function renderPins() {
  const box = $("#pins"); box.innerHTML = "";
  SPOT_IDS.forEach((id, i) => {
    const p = document.createElement("div"); p.className = "pin" + (st.spot === id ? " on" : ""); p.dataset.id = id;
    p.innerHTML = `<b>${i + 1}</b><span>${esc(I18N[st.lang].spots[id].n)}</span>`;
    p.onclick = () => select(id);
    box.append(p);
  });
}
function updatePins() {
  if (!T3) return;
  const build = buildHeight();
  document.querySelectorAll(".pin").forEach((p) => {
    const h = HOT[p.dataset.id];
    const s = T3.project(h.pos);
    p.style.left = s.x + "px"; p.style.top = s.y + "px";
    p.classList.toggle("hide", !s.visible || h.pos[1] > build + 2 || T3.isRiding());
  });
  $("#rMark").style.bottom = Math.min(100, Math.max(0, (T3.targetHeight() / 330) * 100)) + "%";
  requestAnimationFrame(updatePins);
}

/* ---------- 타임라인 ---------- */
const buildHeight = () => {
  const v = $("#tl").value / 1000, TL = I18N[st.lang].timeline;
  for (let i = 1; i < TL.length; i++) if (v <= TL[i][0]) { const [a0, h0] = TL[i - 1], [a1, h1] = TL[i]; return h0 + ((v - a0) / (a1 - a0)) * (Math.min(h1, 330) - h0) + (v >= 1 ? 100 : 0); }
  return 430;
};
function onTimeline() {
  const v = $("#tl").value / 1000, TL = I18N[st.lang].timeline;
  let k = 0; for (let i = 0; i < TL.length; i++) if (v >= TL[i][0] - 1e-6) k = i;
  $("#tlDate").textContent = TL[k][2]; $("#tlText").textContent = TL[k][3];
  T3?.setBuild(v >= 0.999 ? 400 : buildHeight());
}
$("#tl").oninput = onTimeline;

/* ---------- 버튼 ---------- */
document.querySelectorAll("#modeSeg button").forEach((b) => (b.onclick = () => {
  document.querySelectorAll("#modeSeg button").forEach((x) => x.classList.toggle("on", x === b)); T3?.setMode(b.dataset.mode);
}));
$("#overBtn").onclick = () => { st.spot = null; renderInfo(); renderPins(); T3?.stopRide(); $("#altBox").hidden = true; T3?.flyTo(OVER.cam, OVER.target); };
$("#rotBtn").onclick = () => { const on = !$("#rotBtn").classList.contains("on"); $("#rotBtn").classList.toggle("on", on); T3?.setAutoRotate(on); };
$("#rideBtn").onclick = () => {
  if (!T3) return;
  $("#tl").value = 1000; onTimeline();
  $("#altBox").hidden = false;
  T3.elevatorRide((alt) => ($("#altVal").textContent = Math.round(alt) + " m"), () => setTimeout(() => ($("#altBox").hidden = true), 1500));
};
$("#askBtn").onclick = () => ask($("#askIn").value);
$("#askIn").addEventListener("keydown", (e) => e.key === "Enter" && ask($("#askIn").value));
$("#tourBtn").onclick = makeTour;

/* ---------- 언어 / 키 ---------- */
function applyLang() {
  document.documentElement.lang = st.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.innerHTML = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  $("#langBtn").textContent = st.lang === "ko" ? "EN" : "한국어";
  $("#stats").innerHTML = t("stats").map(([a, b]) => `<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join("");
  $("#samples").innerHTML = t("samples").map((q, i) => `<button data-i="${i}">${esc(q)}</button>`).join("");
  $("#samples").querySelectorAll("button").forEach((b) => (b.onclick = () => { $("#askIn").value = b.textContent; ask(b.textContent, +b.dataset.i); }));
  renderInfo(); renderPins(); onTimeline();
  if (st.lastAnswer?.demo) $("#answer").hidden = true;
  if (st.tour && DEMO) { st.tour = DEMO_AI[st.lang].tour; showStop(); }
}
$("#langBtn").onclick = () => { st.lang = st.lang === "ko" ? "en" : "ko"; localStorage.setItem("et3.lang", st.lang); applyLang(); };
function openKey() { $("#keyIn").value = st.key; $("#modelIn").value = st.model; $("#keyDlg").showModal(); }
$("#keyBtn").onclick = openKey;
$("#keySave").onclick = () => {
  st.key = $("#keyIn").value.trim(); st.model = $("#modelIn").value.trim() || "gemini-2.5-flash";
  localStorage.setItem("et3.key", st.key); localStorage.setItem("et3.model", st.model); toast(t("saved"));
};

/* ---------- 시작 ---------- */
applyLang();
try {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) throw new Error("no webgl");
  const mod = await import("./tower.js");
  HOT = mod.HOTSPOTS; OVER = mod.OVERVIEW;
  T3 = mod.createTower($("#view"));
  if (qs.get("mode")) { const b = document.querySelector(`#modeSeg button[data-mode="${qs.get("mode")}"]`); b?.click(); }
  onTimeline();
  requestAnimationFrame(updatePins);
  if (qs.get("spot") && HOT[qs.get("spot")]) select(qs.get("spot"));
} catch (e) {
  console.warn(e);
  $("#view").innerHTML = `<div class="nogl">${t("webgl")}</div>`;
}
window.et3 = { select, ask, makeTour, t3: () => T3, st };
