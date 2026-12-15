import {
  CASE_META,
  TIMELINE,
  EXTERNAL_RESOURCES,
  EXCITEMENT_INGREDIENTS,
  PSYCHOLOGY_FACTORS,
  SWOT_DATA,
  BMC_BLOCKS,
  INFOGRAPHICS_GALLERY,
  GRADE_DATA,
  ROLES_META,
  PITCH_RUBRIC,
  REFLECTION_PROMPTS
} from "./data.js";

import {
  createHeroScene,
  createWorkshopScene,
  createTruckLogisticsScene,
  createShowroomScene,
  WORKSHOP_KITS
} from "./scene3d.js";

// =========================================================================
// STATE & AUDIO
// =========================================================================
const state = {
  grade: "4-5",
  stage: "stage-1",
  xp: 0,
  soundEnabled: true,
  teacherMode: false,
  completedKits: new Set(),
  workshopKit: "lovet",
  workshopStep: 0,
  quizIndex: 0,
  quizStreak: 0,
  quizCorrect: 0,
  quizAnswered: false,
  activeRole: "CEO",
  selectedFocusIdx: 0,
  showroomModelIdx: 0,
  timerSeconds: 300,
  timerInterval: null
};

let audioCtx = null;
function playSfx(type) {
  if (!state.soundEnabled) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "snap") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(130, now + 0.18);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "win") {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = "sine";
        o.frequency.value = freq;
        o.connect(g);
        g.connect(audioCtx.destination);
        g.gain.setValueAtTime(0.11, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.28);
        o.start(now + i * 0.07);
        o.stop(now + i * 0.07 + 0.28);
      });
    }
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function addXP(amount, reason) {
  state.xp += amount;
  document.getElementById("xp-score").textContent = state.xp;
  showToast(`+${amount} XP — ${reason}`);
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2700);
}

function fireConfetti() {
  if (typeof window.confetti === "function") {
    window.confetti({
      particleCount: 70,
      spread: 68,
      origin: { y: 0.65 },
      colors: ["#0051ba", "#ffda1a", "#168053", "#ffffff"]
    });
  }
}

// =========================================================================
// 3D SCENE INSTANCES (Lazy-initialized when tab becomes visible)
// =========================================================================
let heroScene = null;
let workshopScene = null;
let truckScene = null;
let showroomScene = null;

function ensureStageScenes(stageId) {
  if (stageId === "stage-1" && !heroScene) {
    const host = document.getElementById("hero-canvas-host");
    heroScene = createHeroScene(host, (isBuilt) => {
      const btn = document.getElementById("hero-unbox-btn");
      const pill = document.getElementById("hero-status-pill");
      if (isBuilt) {
        btn.textContent = "📦 Pack Back Into Flat Box";
        pill.textContent = "1956 LÖVET Assembled!";
        pill.style.background = "#dcfce7";
      } else {
        btn.textContent = "📦 Unbox & Build 1956 LÖVET Table";
        pill.textContent = "Flat-Pack Box (Ready to Unbox)";
        pill.style.background = "var(--ikea-yellow)";
      }
    });
  }

  if (stageId === "stage-2") {
    if (!workshopScene) {
      workshopScene = createWorkshopScene(document.getElementById("workshop-canvas-host"), () => {
        advanceWorkshopStep(1);
      });
    }
    if (!truckScene) {
      truckScene = createTruckLogisticsScene(document.getElementById("truck-canvas-host"));
      updateTruckMetrics(Number(document.getElementById("truck-count-slider").value));
    }
  }

  if (stageId === "stage-3" && !showroomScene) {
    showroomScene = createShowroomScene(document.getElementById("showroom-canvas-host"), (status, msg) => {
      const pill = document.getElementById("showroom-status-pill");
      pill.textContent = msg;
      pill.style.background = status === "ready" ? "#dcfce7" : status === "loading" ? "#fef08a" : "#e0e7ff";
    });
    selectShowroomModel(state.showroomModelIdx);
  }
}

// =========================================================================
// NAVIGATION & GLOBAL CONTROLS
// =========================================================================
function goToStage(stageId) {
  state.stage = stageId;
  document.querySelectorAll(".stage-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.stage === stageId);
  });
  document.querySelectorAll(".stage-panel").forEach((p) => {
    p.classList.toggle("active", p.id === stageId);
  });
  // Slight delay ensures container dimensions are laid out before WebGL init
  requestAnimationFrame(() => ensureStageScenes(stageId));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".stage-tab").forEach((tab) => {
  tab.addEventListener("click", () => goToStage(tab.dataset.stage));
});

document.querySelectorAll("[data-goto]").forEach((btn) => {
  btn.addEventListener("click", () => goToStage(btn.dataset.goto));
});

document.querySelectorAll(".grade-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    state.grade = pill.dataset.grade;
    document.querySelectorAll(".grade-pill").forEach((p) => p.classList.toggle("active", p === pill));
    state.quizIndex = 0;
    state.quizStreak = 0;
    state.quizCorrect = 0;
    state.quizAnswered = false;
    state.selectedFocusIdx = 0;
    renderGradeContent();
    showToast(`Switched to ${GRADE_DATA[state.grade].label}`);
  });
});

document.getElementById("sound-toggle").addEventListener("click", (e) => {
  state.soundEnabled = !state.soundEnabled;
  e.currentTarget.textContent = state.soundEnabled ? "🔊 Sound On" : "🔇 Muted";
});

document.getElementById("teacher-toggle").addEventListener("click", (e) => {
  state.teacherMode = !state.teacherMode;
  e.currentTarget.classList.toggle("active", state.teacherMode);
  document.getElementById("teacher-drawer").hidden = !state.teacherMode;
});

const fullscreenBtn = document.getElementById("fullscreen-toggle");
function syncFullscreenButton() {
  const isFull = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  fullscreenBtn.classList.toggle("active", isFull);
  fullscreenBtn.textContent = isFull ? "🗗 Exit Fullscreen" : "⛶ Fullscreen";
}

fullscreenBtn.addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const root = document.documentElement;
      if (root.requestFullscreen) await root.requestFullscreen();
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  } catch {
    showToast("Fullscreen mode is blocked by your browser or embed context.");
  }
});

document.addEventListener("fullscreenchange", syncFullscreenButton);
document.addEventListener("webkitfullscreenchange", syncFullscreenButton);

document.getElementById("hero-unbox-btn").addEventListener("click", () => {
  if (!heroScene) return;
  const built = heroScene.toggle();
  playSfx(built ? "win" : "snap");
  if (built) {
    addXP(10, "Unboxed Gillis Lundgren's 1956 LÖVET Table!");
  }
});

// =========================================================================
// STAGE 1: STORY, TIMELINE, GLOSSARY & EXTERNAL RESOURCES
// =========================================================================
function renderStage1Static() {
  // Glossary chips
  const glossHost = document.getElementById("glossary-chips");
  glossHost.innerHTML = CASE_META.glossary
    .map(
      (g) =>
        `<button class="icon-btn" data-term="${g.term}" title="${g.definition}">📖 ${g.term}</button>`
    )
    .join("");
  glossHost.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = CASE_META.glossary.find((x) => x.term === btn.dataset.term);
      openModal(`Glossary: ${item.term}`, `<p style="font-size:1.05rem;">${item.definition}</p>`);
    });
  });

  // Did you know cards
  document.getElementById("did-you-know-grid").innerHTML = CASE_META.didYouKnow
    .map(
      (d) => `
      <div class="fact-card">
        <span class="fact-year">${d.year}</span>
        <h3 style="font-size:1.05rem; margin-bottom:6px;">${d.title}</h3>
        <p style="font-size:0.88rem; color:var(--ink-muted); margin:0;">${d.text}</p>
      </div>`
    )
    .join("");

  // Timeline
  const strip = document.getElementById("timeline-strip");
  const detail = document.getElementById("timeline-detail");
  strip.innerHTML = TIMELINE.map(
    (t, i) => `
      <button class="timeline-node ${i === 1 ? "active" : ""}" data-idx="${i}">
        <div class="yr">${t.year}</div>
        <div class="lbl">${t.title}</div>
      </button>`
  ).join("");

  function selectTimeline(idx) {
    const t = TIMELINE[idx];
    strip.querySelectorAll(".timeline-node").forEach((n, i) => n.classList.toggle("active", i === idx));
    detail.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:4px;">
        <span class="fact-year" style="margin:0;">${t.year}</span>
        <strong style="font-size:1.05rem;">${t.title}</strong>
      </div>
      <p style="margin:0; font-size:0.92rem;">${t.detail}</p>`;
  }
  strip.querySelectorAll(".timeline-node").forEach((n) => {
    n.addEventListener("click", () => {
      playSfx("snap");
      selectTimeline(Number(n.dataset.idx));
    });
  });
  selectTimeline(1);

  // Videos
  document.getElementById("videos-grid").innerHTML = EXTERNAL_RESOURCES.videos
    .map(
      (v) => `
      <div class="video-card">
        <div class="video-frame-wrap">
          <iframe src="${v.embedUrl}" title="${v.title}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </div>
        <div class="video-body">
          <div>
            <span class="tag-badge">${v.source}</span>
            <h4 style="margin-top:6px; font-size:0.98rem;">${v.title}</h4>
            <p style="font-size:0.82rem; color:var(--ink-muted); margin:4px 0 0;">${v.note}</p>
          </div>
          <a href="${v.url}" target="_blank" rel="noopener noreferrer" class="btn-outline" style="width:fit-content; font-size:0.78rem; padding:6px 12px;">
            ▶ Open on YouTube ↗
          </a>
        </div>
      </div>`
    )
    .join("");

  // External articles
  document.getElementById("articles-grid").innerHTML = EXTERNAL_RESOURCES.articles
    .map(
      (a) => `
      <a class="article-link-card" href="${a.url}" target="_blank" rel="noopener noreferrer">
        <div>
          <span class="tag-badge">${a.tag}</span>
          <h4 style="margin-top:8px; font-size:0.98rem;">${a.title} ↗</h4>
          <p style="font-size:0.84rem; color:var(--ink-muted); margin:6px 0 0;">${a.description}</p>
        </div>
        <span style="font-size:0.8rem; font-weight:700; color:var(--ikea-blue);">Visit Resource →</span>
      </a>`
    )
    .join("");
}

// =========================================================================
// STAGE 2: 3D WORKSHOP & TRUCK LOGISTICS
// =========================================================================
function renderKitSelector() {
  const host = document.getElementById("kit-selector");
  host.innerHTML = Object.values(WORKSHOP_KITS)
    .map(
      (k) => `
      <button class="kit-btn ${k.id === state.workshopKit ? "active" : ""}" data-kit="${k.id}">
        <div class="name">${k.name}</div>
        <div class="meta">${k.timeLabel} • ${k.price} • ${state.completedKits.has(k.id) ? "✅ Built" : "Flat-Pack"}</div>
      </button>`
    )
    .join("");

  host.querySelectorAll(".kit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.workshopKit = btn.dataset.kit;
      state.workshopStep = 0;
      if (workshopScene) workshopScene.selectKit(state.workshopKit);
      playSfx("snap");
      renderKitSelector();
      renderWorkshopManual();
    });
  });
}

function renderWorkshopManual() {
  const kit = WORKSHOP_KITS[state.workshopKit];
  const maxSteps = kit.steps.length;
  const displayStepIdx = Math.min(state.workshopStep, maxSteps - 1);
  const stepData = kit.steps[displayStepIdx];

  document.getElementById("workshop-kit-badge").textContent = `${kit.name} (${kit.price})`;
  document.getElementById("manual-art-code").textContent = kit.code;
  document.getElementById("manual-kit-name").textContent = kit.name;
  document.getElementById("manual-step-num").textContent =
    state.workshopStep >= maxSteps ? "✓" : String(state.workshopStep + 1);
  document.getElementById("manual-svg-host").innerHTML = stepData.svg;
  document.getElementById("manual-step-title").textContent =
    state.workshopStep >= maxSteps ? "All Steps Complete!" : `Step ${state.workshopStep + 1}: ${stepData.title}`;
  document.getElementById("manual-step-hint").textContent = stepData.hint;

  const pct = Math.round((state.workshopStep / maxSteps) * 100);
  document.getElementById("manual-progress-fill").style.width = `${pct}%`;
  document.getElementById("workshop-progress-label").textContent = `Step ${state.workshopStep} of ${maxSteps}`;

  const nextBtn = document.getElementById("workshop-next-btn");
  nextBtn.disabled = state.workshopStep >= maxSteps;
  nextBtn.textContent = state.workshopStep >= maxSteps ? "✅ Assembled!" : "🔧 Assemble Next Step!";

  document.getElementById("workshop-complete-banner").style.display =
    state.workshopStep >= maxSteps ? "block" : "none";
}

function advanceWorkshopStep(delta) {
  const kit = WORKSHOP_KITS[state.workshopKit];
  const maxSteps = kit.steps.length;
  const next = Math.max(0, Math.min(maxSteps, state.workshopStep + delta));
  if (next === state.workshopStep) return;

  state.workshopStep = next;
  if (workshopScene) workshopScene.setStep(next);
  renderWorkshopManual();

  if (next === maxSteps) {
    playSfx("win");
    fireConfetti();
    if (!state.completedKits.has(kit.id)) {
      state.completedKits.add(kit.id);
      addXP(25, `Built the ${kit.name}!`);
    }
    renderKitSelector();
  } else {
    playSfx("snap");
  }
}

document.getElementById("workshop-next-btn").addEventListener("click", () => advanceWorkshopStep(1));
document.getElementById("workshop-prev-btn").addEventListener("click", () => advanceWorkshopStep(-1));
document.getElementById("workshop-reset-btn").addEventListener("click", () => {
  state.workshopStep = 0;
  if (workshopScene) workshopScene.setStep(0);
  playSfx("snap");
  renderWorkshopManual();
});

function updateTruckMetrics(count) {
  document.getElementById("truck-count-val").textContent = `${count} unit${count > 1 ? "s" : ""}`;
  const preTrucks = Math.ceil(count / 4);
  const flatTrucks = Math.ceil(count / 24);
  const savedPct = Math.round(((preTrucks * 4 - count * 0.25) / Math.max(1, preTrucks * 4)) * 100);
  const unitPrice = Math.max(35, Math.round(120 - (count >= 4 ? 78 : 55)));

  document.getElementById("metric-trucks-pre").textContent = preTrucks;
  document.getElementById("metric-trucks-flat").textContent = flatTrucks;
  document.getElementById("metric-space-saved").textContent = `${Math.min(83, Math.max(65, savedPct))}%`;
  document.getElementById("metric-unit-price").textContent = `$${unitPrice}`;
  if (truckScene) truckScene.updateCount(count);
}

document.getElementById("truck-count-slider").addEventListener("input", (e) => {
  updateTruckMetrics(Number(e.target.value));
});

// =========================================================================
// STAGE 3: IKEA EFFECT, SHOWROOM GLBs, SWOT, BMC, INFOGRAPHICS
// =========================================================================
document.getElementById("bid-slider").addEventListener("input", (e) => {
  const val = Number(e.target.value);
  const pct = Math.round((val / 10) * 100);
  document.getElementById("bid-readout").textContent = `$${val.toFixed(2)} (${pct}%)`;
  const bar = document.getElementById("user-bid-bar");
  bar.textContent = `${pct}%`;
  bar.style.height = `${Math.min(98, Math.max(22, (pct / 220) * 100))}%`;
});

function selectShowroomModel(idx) {
  state.showroomModelIdx = idx;
  const m = EXTERNAL_RESOURCES.glbShowroomModels[idx];
  document.getElementById("showroom-price-pill").textContent = m.price;
  document.getElementById("showroom-flatpack-pill").textContent = m.flatPackNote;

  document.querySelectorAll(".showroom-model-btn").forEach((b, i) => {
    b.classList.toggle("active", i === idx);
  });

  const scoreLabels = [
    ["Form", m.scores.form],
    ["Function", m.scores.function],
    ["Quality", m.scores.quality],
    ["Sustainability", m.scores.sustainability],
    ["Low Price", m.scores.affordability]
  ];
  document.getElementById("democratic-scores").innerHTML = scoreLabels
    .map(
      ([lbl, sc]) => `
      <div>
        <div style="display:flex; justify-content:space-between; font-size:0.78rem; font-weight:600;">
          <span>${lbl}</span><span class="mono">${sc}/100</span>
        </div>
        <div class="progress-track" style="height:7px; margin:3px 0 0;">
          <div class="progress-fill" style="width:${sc}%;"></div>
        </div>
      </div>`
    )
    .join("");

  if (showroomScene) showroomScene.loadGLB(m.url);
}

function renderStage3Static() {
  // Showroom model list
  const listHost = document.getElementById("showroom-model-list");
  listHost.innerHTML = EXTERNAL_RESOURCES.glbShowroomModels
    .map(
      (m, i) => `
      <button class="kit-btn showroom-model-btn ${i === 0 ? "active" : ""}" data-idx="${i}">
        <div class="name">${m.name} <span style="float:right; color:var(--ikea-blue);">${m.price}</span></div>
        <div class="meta">${m.subtitle}</div>
      </button>`
    )
    .join("");
  listHost.querySelectorAll(".showroom-model-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      playSfx("snap");
      selectShowroomModel(Number(btn.dataset.idx));
    });
  });

  document.querySelectorAll(".showroom-theme-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".showroom-theme-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (showroomScene) showroomScene.setTheme(btn.dataset.theme);
    });
  });

  document.getElementById("showroom-spin-btn").addEventListener("click", (e) => {
    if (!showroomScene) return;
    const spinning = showroomScene.toggleSpin();
    e.currentTarget.classList.toggle("active", spinning);
  });

  // Ingredients
  document.getElementById("ingredients-grid").innerHTML = EXCITEMENT_INGREDIENTS.map(
    (item) => `
    <div class="ingredient-card">
      <div class="emoji">${item.emoji}</div>
      <h4 style="font-size:1rem; margin-bottom:4px;">${item.ingredient}</h4>
      <p style="font-size:0.84rem; margin:0 0 6px;"><strong>What IKEA does:</strong> ${item.does}</p>
      <p style="font-size:0.82rem; color:var(--ikea-blue); margin:0;"><strong>Why it excites:</strong> ${item.why}</p>
    </div>`
  ).join("");

  // Psychology
  document.getElementById("psychology-grid").innerHTML = PSYCHOLOGY_FACTORS.map(
    (p, idx) => `
    <div class="fact-card">
      <span class="fact-year">0${idx + 1}</span>
      <h4 style="font-size:1rem; margin-bottom:4px;">${p.title}</h4>
      <p style="font-size:0.86rem; color:var(--ink-muted); margin:0;">${p.desc}</p>
    </div>`
  ).join("");

  // SWOT
  document.getElementById("swot-grid").innerHTML = `
    <div class="swot-box swot-s"><h4>💪 Strengths</h4><ul>${SWOT_DATA.strengths.map((x) => `<li>${x}</li>`).join("")}</ul></div>
    <div class="swot-box swot-w"><h4>⚠️ Weaknesses</h4><ul>${SWOT_DATA.weaknesses.map((x) => `<li>${x}</li>`).join("")}</ul></div>
    <div class="swot-box swot-o"><h4>🚀 Opportunities</h4><ul>${SWOT_DATA.opportunities.map((x) => `<li>${x}</li>`).join("")}</ul></div>
    <div class="swot-box swot-t"><h4>🛡️ Threats</h4><ul>${SWOT_DATA.threats.map((x) => `<li>${x}</li>`).join("")}</ul></div>
  `;

  // BMC
  document.getElementById("bmc-grid").innerHTML = BMC_BLOCKS.map(
    (b) => `
    <div class="bmc-sticky">
      <h4>${b.title}</h4>
      <ul>${b.items.map((x) => `<li>${x}</li>`).join("")}</ul>
    </div>`
  ).join("");

  // Infographics Gallery
  const infoHost = document.getElementById("infographics-grid");
  infoHost.innerHTML = INFOGRAPHICS_GALLERY.map(
    (img, idx) => `
    <div class="infographic-thumb" data-idx="${idx}">
      <img src="${img.file}" alt="${img.title}" loading="lazy" />
      <div class="cap">
        <strong>${img.title}</strong>
        <div style="color:var(--ink-muted); font-size:0.76rem; margin-top:2px;">${img.caption}</div>
      </div>
    </div>`
  ).join("");

  infoHost.querySelectorAll(".infographic-thumb").forEach((card) => {
    card.addEventListener("click", () => {
      const item = INFOGRAPHICS_GALLERY[Number(card.dataset.idx)];
      openModal(
        item.title,
        `<img src="${item.file}" alt="${item.title}" style="width:100%; border-radius:12px;" /><p style="margin-top:10px; color:var(--ink-muted);">${item.caption}</p>`
      );
    });
  });
}

// =========================================================================
// STAGE 4: GRADE-ADAPTIVE TRIVIA & CASE CHALLENGE
// =========================================================================
function getQuizDeck() {
  const gd = GRADE_DATA[state.grade];
  return [
    ...gd.trivia.map((q) => ({ ...q, badge: "Trivia Time" })),
    ...gd.challenges.map((q) => ({ ...q, badge: "Interactive Case Challenge" }))
  ];
}

function renderQuiz() {
  const deck = getQuizDeck();
  const body = document.getElementById("quiz-body");
  document.getElementById("quiz-grade-label").textContent = GRADE_DATA[state.grade].label;
  document.getElementById("quiz-streak").textContent = state.quizStreak;

  if (state.quizIndex >= deck.length) {
    document.getElementById("quiz-counter").textContent = "Complete!";
    document.getElementById("quiz-progress-fill").style.width = "100%";
    body.innerHTML = `
      <div style="text-align:center; padding: 24px 12px;">
        <div style="font-size:3rem;">🏆</div>
        <h3 style="font-size:1.6rem; margin:8px 0;">Challenge Complete!</h3>
        <p style="font-size:1.05rem; color:var(--ink-muted);">
          You scored <strong>${state.quizCorrect} / ${deck.length}</strong> for ${GRADE_DATA[state.grade].label}!
        </p>
        <div class="cta-row" style="justify-content:center; margin-top:16px;">
          <button id="quiz-restart-btn" class="btn-outline">↺ Play Again</button>
          <button id="quiz-to-pitch-btn" class="btn-primary">🦈 Launch Shark Tank Pitch Studio →</button>
        </div>
      </div>`;
    document.getElementById("quiz-restart-btn").addEventListener("click", () => {
      state.quizIndex = 0;
      state.quizCorrect = 0;
      state.quizStreak = 0;
      state.quizAnswered = false;
      renderQuiz();
    });
    document.getElementById("quiz-to-pitch-btn").addEventListener("click", () => goToStage("stage-5"));
    return;
  }

  const q = deck[state.quizIndex];
  document.getElementById("quiz-counter").textContent = `Question ${state.quizIndex + 1} / ${deck.length}`;
  document.getElementById("quiz-progress-fill").style.width = `${Math.round(((state.quizIndex + 1) / deck.length) * 100)}%`;

  const letters = ["A", "B", "C", "D"];
  body.innerHTML = `
    <span class="tag-badge" style="margin-bottom:10px;">${q.badge}</span>
    <h3 style="font-size:1.25rem; margin-bottom:16px;">${q.q}</h3>
    <div id="quiz-options">
      ${q.options
        .map(
          (opt, idx) => `
          <button class="quiz-option" data-idx="${idx}">
            <span class="opt-letter">${letters[idx]}</span>
            <span>${opt}</span>
          </button>`
        )
        .join("")}
    </div>
    <div id="quiz-feedback" style="display:none; margin-top:14px;"></div>
  `;

  body.querySelectorAll(".quiz-option").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.quizAnswered) return;
      state.quizAnswered = true;
      const chosen = Number(btn.dataset.idx);
      const isRight = chosen === q.answer;

      body.querySelectorAll(".quiz-option").forEach((b, i) => {
        b.disabled = true;
        if (i === q.answer) b.classList.add("correct");
        else if (i === chosen && !isRight) b.classList.add("wrong");
      });

      if (isRight) {
        state.quizCorrect += 1;
        state.quizStreak += 1;
        playSfx("snap");
        addXP(15, `Correct! Streak x${state.quizStreak}`);
        if (state.quizStreak >= 3) fireConfetti();
      } else {
        state.quizStreak = 0;
        playSfx("wrong");
      }
      document.getElementById("quiz-streak").textContent = state.quizStreak;

      const fb = document.getElementById("quiz-feedback");
      fb.style.display = "block";
      fb.innerHTML = `
        <div style="background:${isRight ? "var(--green-soft)" : "var(--red-soft)"}; border:1.5px solid ${isRight ? "var(--green)" : "var(--red)"}; border-radius:14px; padding:14px;">
          <strong>${isRight ? "✅ Spot On!" : "❌ Not Quite!"}</strong>
          <p style="margin:4px 0 12px; font-size:0.9rem;">${q.explanation}</p>
          <button id="quiz-next-btn" class="btn-primary">
            ${state.quizIndex + 1 >= deck.length ? "See Final Score →" : "Next Question →"}
          </button>
        </div>`;

      document.getElementById("quiz-next-btn").addEventListener("click", () => {
        state.quizIndex += 1;
        state.quizAnswered = false;
        renderQuiz();
      });
    });
  });
}

// =========================================================================
// STAGE 5: SHARK TANK PITCH STUDIO
// =========================================================================
function renderPitchStudio() {
  const gd = GRADE_DATA[state.grade];
  document.getElementById("pitch-grade-prompt").textContent = gd.pitchPrompt;

  // Focus areas
  const focusHost = document.getElementById("focus-areas-row");
  focusHost.innerHTML = gd.focusAreas
    .map(
      (f, idx) => `
      <button class="kit-btn ${idx === state.selectedFocusIdx ? "active" : ""}" data-idx="${idx}">
        <div class="name">${f.title}</div>
        <div class="meta" style="margin-top:4px;">${f.statement}</div>
      </button>`
    )
    .join("");
  focusHost.querySelectorAll(".kit-btn").forEach((b) => {
    b.addEventListener("click", () => {
      state.selectedFocusIdx = Number(b.dataset.idx);
      playSfx("snap");
      renderPitchStudio();
    });
  });

  // Role Tabs
  const roleTabsHost = document.getElementById("roles-tabs");
  roleTabsHost.innerHTML = ROLES_META.map(
    (r) => `
    <button class="role-tab ${r.id === state.activeRole ? "active" : ""}"
      data-role="${r.id}"
      style="${r.id === state.activeRole ? `background:${r.color};` : ""}">
      ${r.id}
    </button>`
  ).join("");
  roleTabsHost.querySelectorAll(".role-tab").forEach((t) => {
    t.addEventListener("click", () => {
      state.activeRole = t.dataset.role;
      playSfx("snap");
      renderPitchStudio();
    });
  });

  const roleMeta = ROLES_META.find((r) => r.id === state.activeRole);
  const questions = gd.roleQuestions[state.activeRole];
  document.getElementById("role-detail-box").innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
      <strong style="font-size:1.05rem; color:${roleMeta.color};">${roleMeta.title}</strong>
      <span class="tag-badge">${roleMeta.badge}</span>
    </div>
    <p style="font-size:0.88rem; margin:0 0 10px;">${roleMeta.desc}</p>
    <strong style="font-size:0.84rem;">Guiding Questions for Your Pitch (${gd.label}):</strong>
    <ul style="margin:6px 0 0; padding-left:20px; font-size:0.9rem;">
      ${questions.map((q) => `<li>${q}</li>`).join("")}
    </ul>
  `;

  // Rubric
  document.getElementById("rubric-list").innerHTML = PITCH_RUBRIC.map(
    (r) => `
    <label style="display:flex; gap:10px; align-items:flex-start; background:var(--surface-alt); padding:10px 12px; border-radius:12px; cursor:pointer;">
      <input type="checkbox" style="margin-top:4px; width:18px; height:18px; accent-color:var(--ikea-blue);" />
      <div>
        <strong style="font-size:0.9rem;">${r.title}</strong>
        <div style="font-size:0.8rem; color:var(--ink-muted);">${r.desc}</div>
      </div>
    </label>`
  ).join("");

  // Brainstorming & Final Reflection
  document.getElementById("brainstorming-list").innerHTML = `
    <strong style="font-size:0.88rem; color:var(--ikea-blue);">Grade-Band Brainstorming (${gd.label}):</strong>
    <ul style="margin:6px 0 0; padding-left:18px; font-size:0.88rem;">
      ${gd.brainstorming.map((b) => `<li>${b}</li>`).join("")}
    </ul>
  `;
  document.getElementById("reflection-list").innerHTML = `
    <strong style="font-size:0.88rem; color:var(--ikea-blue);">Step 4 Class Reflection:</strong>
    <ul style="margin:6px 0 0; padding-left:18px; font-size:0.88rem;">
      ${REFLECTION_PROMPTS.map((r) => `<li>${r}</li>`).join("")}
    </ul>
  `;
}

// Simulator calculations
function updatePitchSimulator() {
  const mat = document.getElementById("sim-material").value;
  const flatPct = Number(document.getElementById("sim-flatpack").value);
  const price = Number(document.getElementById("sim-price").value);
  const guide = document.getElementById("sim-guide").value;

  document.getElementById("sim-flat-val").textContent = `${flatPct}% Compact`;
  document.getElementById("sim-price-val").textContent = `$${price}`;

  const matCost = mat === "recycled" ? 14 : mat === "birch" ? 21 : 38;
  const matEco = mat === "recycled" ? 25 : mat === "birch" ? 18 : 10;
  const shippingCost = Math.round((100 - flatPct) * 0.28 + 3);
  const guideCost = guide === "ar" ? 4 : guide === "pictures" ? 1 : 1;
  const guideCx = guide === "ar" ? 25 : guide === "pictures" ? 20 : 6;

  const totalCost = matCost + shippingCost + guideCost;
  const margin = price - totalCost;
  const affordabilityScore = Math.max(0, Math.min(25, Math.round((120 - price) / 3.8)));
  const flatScore = Math.round((flatPct / 95) * 25);

  const demoScore = Math.min(100, matEco + guideCx + affordabilityScore + flatScore);

  document.getElementById("sim-democratic-score").textContent = `${demoScore}/100`;
  const marginEl = document.getElementById("sim-margin");
  marginEl.textContent = `${margin >= 0 ? "+" : ""}$${margin}`;
  marginEl.style.color = margin >= 8 ? "var(--green)" : margin >= 0 ? "#d97706" : "var(--red)";
}

["sim-material", "sim-flatpack", "sim-price", "sim-guide"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updatePitchSimulator);
});

// 5-Minute Pitch Timer
function renderTimer() {
  const m = String(Math.floor(state.timerSeconds / 60)).padStart(2, "0");
  const s = String(state.timerSeconds % 60).padStart(2, "0");
  document.getElementById("pitch-timer-display").textContent = `${m}:${s}`;
}

document.getElementById("timer-start-btn").addEventListener("click", (e) => {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
    e.currentTarget.textContent = "▶ Resume";
    return;
  }
  e.currentTarget.textContent = "⏸ Pause";
  state.timerInterval = setInterval(() => {
    if (state.timerSeconds > 0) {
      state.timerSeconds -= 1;
      renderTimer();
      if (state.timerSeconds === 60) showToast("⏱️ 1 minute remaining in pitch!");
      if (state.timerSeconds === 0) {
        playSfx("win");
        fireConfetti();
        showToast("🎉 Time's up! Great Shark Tank pitch!");
        clearInterval(state.timerInterval);
        state.timerInterval = null;
        document.getElementById("timer-start-btn").textContent = "▶ Start";
      }
    }
  }, 1000);
});

document.getElementById("timer-reset-btn").addEventListener("click", () => {
  clearInterval(state.timerInterval);
  state.timerInterval = null;
  state.timerSeconds = 300;
  document.getElementById("timer-start-btn").textContent = "▶ Start";
  renderTimer();
});

// Export / Preview Pitch Card
document.getElementById("export-pitch-btn").addEventListener("click", () => {
  const gd = GRADE_DATA[state.grade];
  const focus = gd.focusAreas[state.selectedFocusIdx];
  const teamName = document.getElementById("pitch-team-name").value.trim() || "KLIKK Flat-Pack Studio";
  const slogan = document.getElementById("pitch-slogan").value.trim() || "Snap it, style it, own it!";
  const summary = document.getElementById("pitch-summary").value.trim() || "(No idea summary entered yet)";
  const cx = document.getElementById("pitch-cx").value.trim() || "(No customer experience plan entered yet)";
  const risk = document.getElementById("pitch-risk").value.trim() || "(No risk & sustainability plan entered yet)";
  const demoScore = document.getElementById("sim-democratic-score").textContent;
  const price = document.getElementById("sim-price-val").textContent;
  const margin = document.getElementById("sim-margin").textContent;

  playSfx("win");
  fireConfetti();
  addXP(30, "Generated Shark Tank Pitch Deck Card!");

  openModal(
    `🦈 Pitch Card: ${teamName}`,
    `
    <div style="border:2px solid var(--ikea-blue); border-radius:16px; padding:20px; background:#f8fbff;">
      <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
        <span class="tag-badge">${gd.label} • ${focus.title}</span>
        <span class="tag-badge" style="background:var(--ikea-yellow); color:#18191b;">Democratic Score: ${demoScore}</span>
      </div>
      <h2 style="color:var(--ikea-blue); margin-bottom:4px;">${teamName}</h2>
      <p style="font-style:italic; margin:0 0 14px;">"${slogan}"</p>
      <p><strong>Idea Summary:</strong> ${summary}</p>
      <p><strong>Customer Experience & IKEA Effect:</strong> ${cx}</p>
      <p><strong>Sustainability & Risk Plan:</strong> ${risk}</p>
      <div style="background:#fff; padding:10px 14px; border-radius:10px; border:1px solid var(--border); font-weight:600;">
        Pricing Plan: Retail ${price} • Est. Margin ${margin}/unit
      </div>
    </div>
    <div style="margin-top:14px; display:flex; gap:10px; justify-content:flex-end;">
      <button onclick="window.print()" class="btn-primary">🖨️ Print / Save PDF</button>
    </div>`
  );
});

// =========================================================================
// MODAL LIGHTBOX HELPERS
// =========================================================================
function openModal(title, htmlContent) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-content").innerHTML = htmlContent;
  document.getElementById("modal-backdrop").classList.add("open");
}

function closeModal() {
  document.getElementById("modal-backdrop").classList.remove("open");
}

document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("modal-backdrop").addEventListener("click", (e) => {
  if (e.target.id === "modal-backdrop") closeModal();
});

// =========================================================================
// RENDER GRADE-DEPENDENT CONTENT & INIT
// =========================================================================
function renderGradeContent() {
  document.getElementById("hero-grade-label").textContent = GRADE_DATA[state.grade].label;
  renderQuiz();
  renderPitchStudio();
}

renderStage1Static();
renderKitSelector();
renderWorkshopManual();
renderStage3Static();
renderGradeContent();
updatePitchSimulator();
renderTimer();

// Start Stage 1 Hero 3D Scene right away
requestAnimationFrame(() => ensureStageScenes("stage-1"));
