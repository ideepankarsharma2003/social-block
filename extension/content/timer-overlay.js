(() => {
  if (window.__socialBlockOverlayInit) return;
  window.__socialBlockOverlayInit = true;

  const HOST_ID = "social-block-timer-host";
  const POS_STORAGE_KEY = "socialBlockOverlayPos";

  if (document.getElementById(HOST_ID)) return;

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText = [
    "position: fixed",
    "top: 16px",
    "right: 16px",
    "z-index: 2147483647",
    "pointer-events: auto",
    "font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
  ].join(";");

  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    :host { all: initial; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 7px 10px 7px 12px;
      border-radius: 999px;
      background: rgba(7, 8, 7, 0.88);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(163, 230, 53, 0.38);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      color: #f4f4f5;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12.5px;
      line-height: 1;
      user-select: none;
      cursor: grab;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .pill.is-dragging {
      cursor: grabbing;
    }
    .pill.is-warning {
      border-color: rgba(250, 204, 21, 0.55);
    }
    .pill.is-critical {
      border-color: rgba(239, 68, 68, 0.72);
      box-shadow: 0 0 20px rgba(239, 68, 68, 0.28), 0 12px 32px rgba(0, 0, 0, 0.55);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #a3e635;
      box-shadow: 0 0 8px rgba(163, 230, 53, 0.8);
      flex-shrink: 0;
      animation: sb-pulse 2s ease-in-out infinite;
    }
    .pill.is-warning .dot {
      background: #facc15;
      box-shadow: 0 0 8px rgba(250, 204, 21, 0.8);
    }
    .pill.is-critical .dot {
      background: #ef4444;
      box-shadow: 0 0 10px rgba(239, 68, 68, 0.9);
      animation-duration: 0.8s;
    }
    @keyframes sb-pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.25); opacity: 0.7; }
    }
    .time {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: #ffffff;
    }
    .suffix {
      font-size: 11px;
      font-weight: 600;
      color: #a1a1aa;
    }
    .pill.is-minimized .suffix,
    .pill.is-minimized .lock-btn {
      display: none;
    }
    .lock-btn {
      appearance: none;
      border: 1px solid rgba(239, 68, 68, 0.45);
      background: rgba(239, 68, 68, 0.16);
      color: #fca5a5;
      font-size: 11px;
      font-weight: 800;
      padding: 4px 9px;
      border-radius: 999px;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .lock-btn:hover {
      background: #ef4444;
      color: #ffffff;
    }
    .min-btn {
      appearance: none;
      border: none;
      background: rgba(255, 255, 255, 0.08);
      color: #d4d4d8;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      font-size: 13px;
      font-weight: 700;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }
    .min-btn:hover {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
    }
    @media (prefers-reduced-motion: reduce) {
      .dot { animation: none; }
    }
  `;

  const pill = document.createElement("div");
  pill.className = "pill";
  pill.setAttribute("role", "status");
  pill.setAttribute("aria-label", "Social Block active pass timer");

  const dot = document.createElement("span");
  dot.className = "dot";

  const timeEl = document.createElement("span");
  timeEl.className = "time";
  timeEl.textContent = "--:--";

  const suffixEl = document.createElement("span");
  suffixEl.className = "suffix";
  suffixEl.textContent = "left";

  const lockBtn = document.createElement("button");
  lockBtn.type = "button";
  lockBtn.className = "lock-btn";
  lockBtn.textContent = "Lock";
  lockBtn.title = "Lock this site immediately";

  const minBtn = document.createElement("button");
  minBtn.type = "button";
  minBtn.className = "min-btn";
  minBtn.textContent = "−";
  minBtn.title = "Minimize timer";

  pill.append(dot, timeEl, suffixEl, lockBtn, minBtn);
  shadow.append(style, pill);

  let currentPass = null;
  let matchedDomain = null;
  let tickTimer = null;
  let expiryDispatched = false;

  function applySavedPosition() {
    try {
      const raw = sessionStorage.getItem(POS_STORAGE_KEY);
      if (!raw) return;
      const pos = JSON.parse(raw);
      if (typeof pos?.left === "number" && typeof pos?.top === "number") {
        const maxLeft = Math.max(8, window.innerWidth - 180);
        const maxTop = Math.max(8, window.innerHeight - 48);
        host.style.right = "auto";
        host.style.left = `${Math.max(8, Math.min(maxLeft, pos.left))}px`;
        host.style.top = `${Math.max(8, Math.min(maxTop, pos.top))}px`;
      }
    } catch {
      // ignore storage errors
    }
  }

  function destroyOverlay() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    host.remove();
    window.__socialBlockOverlayInit = false;
  }

  function renderTick() {
    if (!currentPass || typeof currentPass.expiresAt !== "number") return;
    const remainingMs = currentPass.expiresAt - Date.now();
    if (remainingMs <= 0) {
      timeEl.textContent = "00:00";
      suffixEl.textContent = "closing...";
      pill.classList.remove("is-warning");
      pill.classList.add("is-critical");
      if (!expiryDispatched) {
        expiryDispatched = true;
        chrome.runtime.sendMessage({ type: "CHECK_EXPIRY" }).catch(() => {});
      }
      return;
    }

    const totalSec = Math.ceil(remainingMs / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    timeEl.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    suffixEl.textContent = "left";

    pill.classList.toggle("is-critical", totalSec <= 30);
    pill.classList.toggle("is-warning", totalSec > 30 && totalSec <= 120);
  }

  // Drag-to-reposition support
  let dragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  pill.addEventListener("pointerdown", (e) => {
    if (e.target === lockBtn || e.target === minBtn) return;
    dragging = true;
    pill.classList.add("is-dragging");
    const rect = host.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    if (pill.setPointerCapture && e.pointerId != null) {
      try {
        pill.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  });

  pill.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const rect = host.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    const left = Math.max(8, Math.min(maxLeft, e.clientX - dragOffsetX));
    const top = Math.max(8, Math.min(maxTop, e.clientY - dragOffsetY));
    host.style.right = "auto";
    host.style.left = `${left}px`;
    host.style.top = `${top}px`;
  });

  function stopDrag() {
    if (!dragging) return;
    dragging = false;
    pill.classList.remove("is-dragging");
    const rect = host.getBoundingClientRect();
    try {
      sessionStorage.setItem(
        POS_STORAGE_KEY,
        JSON.stringify({ left: rect.left, top: rect.top })
      );
    } catch {
      // ignore
    }
  }

  pill.addEventListener("pointerup", stopDrag);
  pill.addEventListener("pointercancel", stopDrag);

  minBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const minimized = pill.classList.toggle("is-minimized");
    minBtn.textContent = minimized ? "+" : "−";
    minBtn.title = minimized ? "Expand timer" : "Minimize timer";
  });

  lockBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    lockBtn.disabled = true;
    lockBtn.textContent = "...";
    await chrome.runtime.sendMessage({
      type: "LOCK_NOW",
      domain: matchedDomain || window.location.hostname
    });
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== "SYNC_OVERLAY_PASS") return;
    if (!msg.pass || msg.pass.expiresAt <= Date.now()) {
      destroyOverlay();
      return;
    }
    matchedDomain = msg.domain || matchedDomain;
    currentPass = msg.pass;
    expiryDispatched = false;
    renderTick();
  });

  async function initOverlay() {
    try {
      const res = await chrome.runtime.sendMessage({
        type: "GET_ACTIVE_PASS_FOR_DOMAIN",
        domain: window.location.hostname
      });
      if (!res?.ok || !res.pass || res.pass.expiresAt <= Date.now()) {
        destroyOverlay();
        return;
      }
      matchedDomain = res.domain;
      currentPass = res.pass;
      applySavedPosition();
      document.documentElement.appendChild(host);
      renderTick();
      tickTimer = setInterval(renderTick, 1000);
    } catch {
      destroyOverlay();
    }
  }

  initOverlay();
})();
