(() => {
  const cfg = window.COLLEGE_BOT_CONFIG || {};
  const API = cfg.apiBaseUrl || "http://localhost:4000";
  const storageKey = "college-bot-session-id";
  let sessionId = getOrCreateSessionId();

  const style = document.createElement("style");
  style.textContent = `
    .cbot-root,
    .cbot-root * {
      box-sizing: border-box;
      font-family: Sora, system-ui, -apple-system, Segoe UI, sans-serif;
    }

    .cbot-root {
      --cbot-accent: #5ccfd2;
      --cbot-accent-deep: #3659a7;
      --cbot-accent-soft: #a7e5f0;
      --cbot-shell: #2c2f39;
      --cbot-shell-deep: #161922;
      --cbot-rim: #d6dae6;
      --cbot-ink: #1f2733;
      --cbot-surface: #f6f9fb;
      position: fixed;
      right: 18px;
      bottom: 18px;
      z-index: 2147483000;
      user-select: none;
    }

    .cbot-orb {
      width: 92px;
      height: 92px;
      border: 0;
      background: transparent;
      padding: 0;
      cursor: grab;
      position: relative;
      display: grid;
      place-items: center;
      overflow: visible;
      touch-action: none;
      animation: cbot-float 3.1s ease-in-out infinite;
      filter: drop-shadow(0 15px 30px rgba(15, 20, 34, 0.25));
    }

    .cbot-orb:hover {
      transform: translateY(-2px) scale(1.02);
    }

    .cbot-orb.grabbing {
      cursor: grabbing;
      animation: none;
    }

    .cbot-shell {
      width: 80px;
      height: 80px;
      border-radius: 25px;
      position: relative;
      background:
        radial-gradient(circle at 32% 25%, rgba(255, 255, 255, 0.08), transparent 30%),
        linear-gradient(145deg, #343843 0%, var(--cbot-shell) 35%, var(--cbot-shell-deep) 100%);
      box-shadow:
        inset 0 0 0 3px rgba(255, 255, 255, 0.12),
        inset 0 -10px 18px rgba(0, 0, 0, 0.28),
        0 12px 24px rgba(6, 10, 18, 0.12);
    }

    .cbot-display {
      position: absolute;
      inset: 11px 12px 12px;
      border-radius: 18px;
      background:
        radial-gradient(circle at 50% 18%, rgba(255, 255, 255, 0.08), transparent 26%),
        linear-gradient(145deg, #23262e 0%, #14171d 100%);
      box-shadow:
        inset 0 0 0 4px rgba(255, 255, 255, 0.74),
        inset 0 -12px 16px rgba(0, 0, 0, 0.24),
        0 0 0 1px rgba(255, 255, 255, 0.14);
    }

    .cbot-sensor {
      position: absolute;
      top: 4px;
      left: 50%;
      width: 7px;
      height: 7px;
      border-radius: 999px;
      transform: translateX(-50%);
      background: rgba(255, 255, 255, 0.15);
      box-shadow: 0 0 10px rgba(92, 207, 210, 0.4);
    }

    .cbot-face {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
    }

    .cbot-headset-band {
      position: absolute;
      top: -8px;
      left: 50%;
      width: 78px;
      height: 34px;
      transform: translateX(-50%);
      border: 5px solid rgba(106, 108, 214, 0.95);
      border-bottom: none;
      border-left-color: rgba(92, 207, 210, 0.95);
      border-right-color: rgba(92, 207, 210, 0.95);
      border-radius: 36px 36px 0 0;
      pointer-events: none;
      box-shadow: 0 -1px 0 rgba(255, 255, 255, 0.16);
    }

    .cbot-ear {
      position: absolute;
      top: 21px;
      width: 18px;
      height: 24px;
      border-radius: 12px;
      background: linear-gradient(145deg, #7377a9 0%, #343a66 100%);
      box-shadow:
        inset 0 0 0 2px rgba(255, 255, 255, 0.1),
        0 0 0 1px rgba(0, 0, 0, 0.18);
      pointer-events: none;
    }

    .cbot-ear.left {
      left: -8px;
    }

    .cbot-ear.right {
      right: -8px;
    }

    .cbot-ear::after {
      content: "";
      position: absolute;
      inset: 4px;
      border-radius: 10px;
      background: radial-gradient(circle at 50% 50%, rgba(92, 207, 210, 0.95) 0%, rgba(92, 207, 210, 0.2) 52%, transparent 73%);
      box-shadow: 0 0 10px rgba(92, 207, 210, 0.6);
    }

    .cbot-eyes {
      position: absolute;
      top: 24px;
      display: flex;
      gap: 9px;
      align-items: center;
      justify-content: center;
    }

    .cbot-eye {
      width: 20px;
      height: 20px;
      border-radius: 7px;
      position: relative;
      overflow: hidden;
      background: rgba(92, 207, 210, 0.16);
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, 0.08),
        0 0 16px rgba(92, 207, 210, 0.45);
      transform-origin: center;
      transition: transform 0.12s ease, box-shadow 0.12s ease;
    }

    .cbot-eye.neutral {
      transform: scaleY(1);
    }

    .cbot-eye.think {
      transform: scaleY(0.68);
    }

    .cbot-eye.talk {
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, 0.08),
        0 0 20px rgba(243, 217, 139, 0.9),
        0 0 10px rgba(92, 207, 210, 0.3);
    }

    .cbot-pupil {
      width: 12px;
      height: 12px;
      border-radius: 4px;
      position: absolute;
      background: #69fff6;
      box-shadow: 0 0 10px rgba(105, 255, 246, 0.75);
      transition: transform 0.08s linear;
      left: 4px;
      top: 4px;
    }

    .cbot-eyelid {
      position: absolute;
      inset: 0;
      border-radius: 7px;
      background: var(--cbot-shell-deep);
      transform: translateY(-120%);
      animation: cbot-blink 4.5s infinite;
      pointer-events: none;
    }

    .cbot-mouth {
      position: absolute;
      bottom: 14px;
      left: 50%;
      transform: translateX(-50%);
      border: 2px solid rgba(105, 255, 246, 0.96);
      border-top: none;
      border-radius: 0 0 16px 16px;
      box-shadow: 0 0 10px rgba(105, 255, 246, 0.55);
      transition: all 0.18s ease;
      pointer-events: none;
    }

    .cbot-mouth.neutral {
      width: 18px;
      height: 8px;
      opacity: 0.9;
    }

    .cbot-mouth.smile {
      width: 22px;
      height: 10px;
      opacity: 0.96;
      transform: translateX(-50%) translateY(-1px);
    }

    .cbot-mouth.amuse {
      width: 24px;
      height: 11px;
      border-radius: 0 0 22px 22px;
      transform: translateX(-50%) translateY(-1px) rotate(-4deg);
      box-shadow: 0 0 12px rgba(105, 255, 246, 0.7);
    }

    .cbot-mouth.surprise {
      width: 12px;
      height: 14px;
      border-radius: 999px;
      background: rgba(105, 255, 246, 0.1);
      box-shadow: 0 0 12px rgba(243, 217, 139, 0.8);
    }

    .cbot-mouth.sad {
      width: 18px;
      height: 9px;
      border-radius: 18px 18px 0 0;
      border-top: 2px solid rgba(105, 255, 246, 0.96);
      border-bottom: none;
      transform: translateX(-50%) translateY(1px);
      box-shadow: 0 0 10px rgba(105, 255, 246, 0.45);
    }

    .cbot-mouth.think {
      width: 12px;
      height: 4px;
      border-radius: 10px;
      opacity: 0.8;
    }

    .cbot-mouth.talk {
      width: 18px;
      height: 12px;
      border-radius: 999px;
      animation: cbot-mouth-talk 0.45s ease-in-out infinite;
      background: rgba(105, 255, 246, 0.1);
    }

    .cbot-panel {
      position: absolute;
      right: 0;
      bottom: 88px;
      width: min(410px, calc(100vw - 18px));
      height: min(620px, calc(100vh - 108px));
      display: grid;
      grid-template-rows: auto 1fr auto;
      background: var(--cbot-surface);
      border: 1px solid #d8dce8;
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 26px 64px rgba(18, 28, 56, 0.28);
      transform: translateY(10px) scale(0.96);
      opacity: 0;
      pointer-events: none;
      transition: 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .cbot-root[data-anchor="left"] .cbot-panel {
      left: 0;
      right: auto;
      transform-origin: bottom left;
    }

    .cbot-root[data-anchor="right"] .cbot-panel {
      right: 0;
      left: auto;
      transform-origin: bottom right;
    }

    .cbot-root.open .cbot-panel {
      transform: translateY(0) scale(1);
      opacity: 1;
      pointer-events: auto;
    }

    .cbot-head {
      padding: 14px;
      color: #fff;
      background:
        radial-gradient(circle at 90% 12%, rgba(245, 200, 74, 0.45), transparent 34%),
        linear-gradient(125deg, var(--cbot-accent-deep), #24395e);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .cbot-title {
      font-weight: 800;
      letter-spacing: 0.03em;
      font-size: 14px;
    }

    .cbot-status {
      font-size: 11px;
      padding: 5px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.2);
    }

    .cbot-feed {
      padding: 14px;
      overflow: auto;
      display: grid;
      align-content: start;
      gap: 9px;
      background:
        radial-gradient(circle at 98% 0%, rgba(92, 207, 210, 0.16), transparent 32%),
        linear-gradient(180deg, #fcfbf8 0%, #f3f4f8 100%);
    }

    .cbot-msg {
      max-width: 90%;
      white-space: pre-wrap;
      line-height: 1.48;
      padding: 10px 11px;
      border-radius: 12px;
      font-size: 13px;
      border: 1px solid transparent;
      animation: cbot-rise 0.24s ease;
    }

    .cbot-msg-text {
      white-space: pre-wrap;
    }

    .cbot-sources {
      margin-top: 10px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .cbot-sources-label {
      width: 100%;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: rgba(31, 39, 51, 0.7);
    }

    .cbot-source-btn {
      border: 1px solid rgba(54, 89, 167, 0.22);
      background: linear-gradient(125deg, rgba(54, 89, 167, 0.09), rgba(92, 207, 210, 0.14));
      color: #24395e;
      border-radius: 999px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }

    .cbot-source-btn:hover {
      transform: translateY(-1px);
      background: linear-gradient(125deg, rgba(54, 89, 167, 0.14), rgba(92, 207, 210, 0.2));
    }

    .cbot-bot {
      justify-self: start;
      background: linear-gradient(180deg, #ffffff 0%, #f7fbff 100%);
      color: var(--cbot-ink);
      border-color: #dfe3ef;
      box-shadow: 0 8px 18px rgba(54, 89, 167, 0.06);
    }

    .cbot-user {
      justify-self: end;
      background: linear-gradient(125deg, var(--cbot-accent-deep), var(--cbot-accent));
      color: #fff;
    }

    .cbot-update {
      justify-self: stretch;
      max-width: 100%;
      background: #fff6d7;
      border-color: #efcf66;
      color: #4e3600;
    }

    .cbot-form {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 8px;
      padding: 11px;
      border-top: 1px solid #d8dce8;
      background: #fff;
    }

    .cbot-input {
      width: 100%;
      border-radius: 11px;
      border: 1px solid #cfd5e3;
      background: #fff;
      color: #111;
      padding: 10px 11px;
      font-size: 13px;
      outline: none;
    }

    .cbot-input:focus {
      border-color: var(--cbot-accent-deep);
      box-shadow: 0 0 0 3px rgba(54, 89, 167, 0.16);
    }

    .cbot-send {
      border: 0;
      border-radius: 11px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 700;
      color: #fff;
      background: linear-gradient(125deg, #24395e, var(--cbot-accent-deep));
      padding: 0 15px;
      transition: transform 0.2s ease;
    }

    .cbot-send:hover:not(:disabled) {
      transform: scale(1.04);
    }

    .cbot-send:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    @keyframes cbot-rise {
      from {
        transform: translateY(7px);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }

    @keyframes cbot-blink {
      0%, 92%, 100% {
        transform: translateY(-120%);
      }
      94%, 98% {
        transform: translateY(0%);
      }
    }

    @keyframes cbot-float {
      0%, 100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-7px);
      }
    }

    @keyframes cbot-mouth-talk {
      0%, 100% {
        transform: translateX(-50%) scaleY(0.84);
      }
      50% {
        transform: translateX(-50%) scaleY(1.2);
      }
    }

    @keyframes cbot-eye-pulse {
      0%, 100% {
        transform: scale(1);
      }
      50% {
        transform: scale(1.22);
      }
    }

    @media (max-width: 640px) {
      .cbot-root {
        right: 10px;
        bottom: 10px;
      }

      .cbot-panel {
        width: min(100vw - 12px, 420px);
        height: min(76vh, 620px);
        bottom: 80px;
      }

      .cbot-orb {
        width: 84px;
        height: 84px;
      }
    }
  `;

  const root = document.createElement("div");
  root.className = "cbot-root";

  root.innerHTML = `
    <section class="cbot-panel" aria-label="College AI Assistant">
      <header class="cbot-head">
        <strong class="cbot-title">${escapeHtml(cfg.title || "N.O.V.A. Campus AI")}</strong>
        <span class="cbot-status" data-role="status">Connecting...</span>
      </header>
      <div class="cbot-feed" data-role="feed"></div>
      <form class="cbot-form" data-role="form">
        <input class="cbot-input" data-role="input" placeholder="Ask admissions, notices, placements..." />
        <button class="cbot-send" type="submit" data-role="send">Send</button>
      </form>
    </section>

    <button class="cbot-orb" type="button" aria-label="Open AI Assistant" data-role="toggle">
      <div class="cbot-shell">
        <div class="cbot-display"></div>
        <div class="cbot-face">
          <div class="cbot-sensor"></div>
          <div class="cbot-headset-band"></div>
          <div class="cbot-ear left"></div>
          <div class="cbot-ear right"></div>
          <div class="cbot-eyes">
            <div class="cbot-eye neutral">
              <div class="cbot-pupil"></div>
              <div class="cbot-eyelid"></div>
            </div>
            <div class="cbot-eye neutral">
              <div class="cbot-pupil"></div>
              <div class="cbot-eyelid"></div>
            </div>
          </div>
          <div class="cbot-mouth neutral" data-role="mouth"></div>
        </div>
      </div>
    </button>
  `;

  document.head.appendChild(style);
  document.body.appendChild(root);

  const feed = root.querySelector('[data-role="feed"]');
  const form = root.querySelector('[data-role="form"]');
  const input = root.querySelector('[data-role="input"]');
  const send = root.querySelector('[data-role="send"]');
  const toggle = root.querySelector('[data-role="toggle"]');
  const status = root.querySelector('[data-role="status"]');
  const mouth = root.querySelector('[data-role="mouth"]');
  const eyes = root.querySelectorAll('.cbot-eye');
  const pupils = root.querySelectorAll('.cbot-pupil');

  const creatorResponses = [
    "I was created by Varadraj, aka Spidy. He gave me superpowers for campus support.",
    "My builder is Varadraj, and he goes by Spidy.",
    "Spidy built me. His real name is Varadraj.",
    "Varadraj developed me, and his codename is Spidy. Friendly neighborhood college assistant style.",
    "I am powered by Varadraj, known as Spidy. He trained me for student questions.",
    "Creator reveal: Varadraj, also called Spidy. He is the one behind this campus assistant."
  ];

  const creatorKeywords = [
    "who built you",
    "who created you",
    "who made you",
    "who developed you",
    "your creator",
    "your developer",
    "who coded you",
    "who programmed you",
    "varadraj",
    "spidy"
  ];

  let mouthResetTimer = null;
  let speakingTimer = null;

  let dragState = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origLeft: 0,
    origTop: 0
  };

  const PANEL_MARGIN = 18;
  const MOBILE_BREAKPOINT = 640;

  setEmotion("neutral");
  setMouth("neutral");

  function getClientPos(ev) {
    if (ev.touches && ev.touches[0]) {
      return { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
    }
    return { x: ev.clientX, y: ev.clientY };
  }

  function getPanelWidth() {
    if (window.innerWidth <= MOBILE_BREAKPOINT) {
      return Math.max(0, window.innerWidth - 12);
    }

    return Math.min(410, Math.max(0, window.innerWidth - 18));
  }

  function updatePanelAnchor() {
    const rect = root.getBoundingClientRect();
    const panelWidth = getPanelWidth();
    const enoughSpaceOnRight = rect.left + panelWidth <= window.innerWidth - PANEL_MARGIN;
    root.dataset.anchor = enoughSpaceOnRight ? "left" : "right";
  }

  function startDrag(ev) {
    const pos = getClientPos(ev);
    dragState.active = true;
    dragState.moved = false;
    dragState.startX = pos.x;
    dragState.startY = pos.y;

    const rect = root.getBoundingClientRect();
    root.style.left = `${rect.left}px`;
    root.style.top = `${rect.top}px`;
    root.style.right = "auto";
    root.style.bottom = "auto";
    updatePanelAnchor();

    dragState.origLeft = rect.left;
    dragState.origTop = rect.top;
    toggle.classList.add("grabbing");
  }

  function moveDrag(ev) {
    if (!dragState.active) return;

    const pos = getClientPos(ev);
    const deltaX = pos.x - dragState.startX;
    const deltaY = pos.y - dragState.startY;

    if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
      dragState.moved = true;
    }

    const rect = toggle.getBoundingClientRect();
    const maxX = window.innerWidth - rect.width;
    const maxY = window.innerHeight - rect.height;

    const newX = clamp(dragState.origLeft + deltaX, 0, maxX);
    const newY = clamp(dragState.origTop + deltaY, 0, maxY);

    root.style.left = `${newX}px`;
    root.style.top = `${newY}px`;
    updatePanelAnchor();

    if (ev.cancelable) ev.preventDefault();
  }

  function endDrag() {
    if (!dragState.active) return;
    dragState.active = false;
    toggle.classList.remove("grabbing");

    window.setTimeout(() => {
      dragState.moved = false;
    }, 0);
  }

  toggle.addEventListener("mousedown", startDrag);
  toggle.addEventListener("touchstart", startDrag, { passive: true });
  document.addEventListener("mousemove", moveDrag, { passive: false });
  document.addEventListener("touchmove", moveDrag, { passive: false });
  document.addEventListener("mouseup", endDrag);
  document.addEventListener("touchend", endDrag);

  toggle.addEventListener("click", () => {
    if (dragState.moved) return;
    if (root.classList.contains("open")) {
      closeWidget();
      return;
    }
    openWidget();
  });

  document.addEventListener("mousemove", (ev) => {
    if (!pupils.length) return;

    pupils.forEach((pupil) => {
      const eye = pupil.parentElement;
      const rect = eye.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      const radius = 3;
      pupil.style.transform = `translate(${Math.cos(angle) * radius}px, ${Math.sin(angle) * radius}px)`;
    });
  });

  function setEmotion(mode) {
    eyes.forEach((eye) => {
      eye.classList.remove("neutral", "think", "talk");
      eye.classList.add(mode);
    });
  }

  function setMouth(mode) {
    mouth.classList.remove("neutral", "smile", "think", "talk");
    mouth.classList.remove("amuse", "surprise", "sad");
    mouth.classList.add(mode);
  }

  function mouthMoodForText(text) {
    const lower = String(text || "").toLowerCase();

    if (/thanks|thank you|great|good|nice|welcome|glad/.test(lower)) return "smile";
    if (/haha|lol|funny|amuse|joke|awesome|cool|yay/.test(lower)) return "amuse";
    if (/sorry|can't|cannot|unable|issue|problem|error|trouble/.test(lower)) return "sad";
    if (/[!?]{2,}|wow|surprise/.test(lower)) return "surprise";
    return "smile";
  }

  function applyBotExpression(text) {
    const mood = mouthMoodForText(text);
    window.clearTimeout(speakingTimer);
    window.clearTimeout(mouthResetTimer);

    setEmotion(mood === "sad" ? "think" : "talk");
    setMouth("talk");

    speakingTimer = window.setTimeout(() => {
      setEmotion(mood === "sad" ? "think" : "neutral");
      setMouth(mood);
    }, 180);

    mouthResetTimer = window.setTimeout(() => {
      setEmotion("neutral");
      setMouth(mood);
    }, 1250);
  }

  function addMessage(text, kind = "bot", citations = []) {
    const node = document.createElement("article");
    node.className = `cbot-msg cbot-${kind}`;

    const textNode = document.createElement("div");
    textNode.className = "cbot-msg-text";
    textNode.textContent = text;
    node.appendChild(textNode);

    if (kind === "bot" && Array.isArray(citations) && citations.length > 0) {
      const sourceWrap = document.createElement("div");
      sourceWrap.className = "cbot-sources";

      const sourceLabel = document.createElement("div");
      sourceLabel.className = "cbot-sources-label";
      sourceLabel.textContent = "Sources";
      sourceWrap.appendChild(sourceLabel);

      citations.slice(0, 3).forEach((citation, index) => {
        if (!citation?.url) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cbot-source-btn";
        button.textContent = citation.title || `Source ${index + 1}`;
        button.addEventListener("click", () => {
          window.open(citation.url, "_blank", "noopener,noreferrer");
        });
        sourceWrap.appendChild(button);
      });

      node.appendChild(sourceWrap);
    }

    feed.appendChild(node);
    feed.scrollTop = feed.scrollHeight;

    if (kind === "bot") {
      applyBotExpression(text);
    }
  }

  function isCreatorQuestion(question) {
    const lower = question.toLowerCase();
    return creatorKeywords.some((key) => lower.includes(key));
  }

  function getCreatorResponse() {
    return creatorResponses[Math.floor(Math.random() * creatorResponses.length)];
  }

  function openWidget() {
    updatePanelAnchor();
    root.classList.add("open");
    window.setTimeout(() => input.focus(), 80);
  }

  function closeWidget() {
    root.classList.remove("open");
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closeWidget();
  });

  window.addEventListener("resize", updatePanelAnchor);

  addMessage(cfg.greeting || "Hey, I am N.O.V.A. Ask me anything about your college.");

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const question = input.value.trim();
    if (!question) return;

    addMessage(question, "user");
    input.value = "";
    send.disabled = true;
    setEmotion("think");
    setMouth("think");

    if (isCreatorQuestion(question)) {
      addMessage(getCreatorResponse(), "bot");
      send.disabled = false;
      return;
    }

    try {
      const res = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, sessionId })
      });

      const data = await res.json();
      sessionId = data.sessionId || sessionId;
      persistSessionId(sessionId);

      addMessage(data.answer, "bot", data.citations || []);
    } catch {
      addMessage("I cannot reach the server right now. Please try again in a moment.", "bot");
    } finally {
      send.disabled = false;
      if (!mouth.classList.contains("talk") && !mouth.classList.contains("amuse") && !mouth.classList.contains("surprise") && !mouth.classList.contains("sad")) {
        setEmotion("neutral");
        setMouth("smile");
      }
    }
  });

  const stream = new EventSource(`${API}/api/updates`);
  stream.onopen = () => {
    status.textContent = "Live";
  };
  stream.onerror = () => {
    status.textContent = "Reconnecting";
  };
  stream.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === "site_changes" && payload.changes?.length) {
        const summary = payload.changes
          .slice(0, 4)
          .map((c) => `${String(c.type || "update").toUpperCase()}: ${c.title}`)
          .join(" | ");
        addMessage(`Website update detected\n${summary}`, "update");
      }
    } catch {
      // Ignore malformed event data.
    }
  };

  if (window.innerWidth > 760) {
    updatePanelAnchor();
    openWidget();
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function getSourceLabel(language) {
    if (language === "mr") return "स्त्रोत";
    if (language === "hi") return "स्रोत";
    return "Sources";
  }

  function getOrCreateSessionId() {
    try {
      const existing = localStorage.getItem(storageKey);
      if (existing) return existing;
      const next = createId();
      localStorage.setItem(storageKey, next);
      return next;
    } catch {
      return createId();
    }
  }

  function persistSessionId(value) {
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // Ignore localStorage failures.
    }
  }

  function createId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `sess-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
})();
