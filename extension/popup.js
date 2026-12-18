import {
  domainToMatchPatterns,
  extractDomainFromUrl,
  extractTargetUrl,
  normalizeDomain
} from "./lib/domains.js";
import { getSiteIconSources } from "./lib/site-icons.js";
import { saveSettings } from "./lib/storage.js";

const tabBlockBtn = document.getElementById("tab-block");
const tabFocusBtn = document.getElementById("tab-focus");
const focusPassBadgeEl = document.getElementById("focus-pass-badge");
const panelBlock = document.getElementById("panel-block");
const panelFocus = document.getElementById("panel-focus");
const openOptionsBtn = document.getElementById("open-options-btn");
const focusSettingsBtn = document.getElementById("focus-settings-btn");

const siteFaviconEl = document.getElementById("site-favicon");
const siteMonogramEl = document.getElementById("site-monogram");
const currentDomainEl = document.getElementById("current-domain");
const currentStatusEl = document.getElementById("current-status");

const activePassBannerEl = document.getElementById("active-pass-banner");
const passCountdownEl = document.getElementById("pass-countdown");
const lockCurrentBtn = document.getElementById("lock-current-btn");

const changeSitesBtn = document.getElementById("change-sites-btn");
const inlineDrawerEl = document.getElementById("inline-sites-drawer");
const addSiteFormEl = document.getElementById("add-site-form");
const addSiteInputEl = document.getElementById("add-site-input");
const drawerErrorEl = document.getElementById("drawer-error");
const drawerSiteListEl = document.getElementById("drawer-site-list");

const toggleSiteBtn = document.getElementById("toggle-site-btn");
const toggleSiteLabelEl = document.getElementById("toggle-site-label");

const activePassesListEl = document.getElementById("active-passes-list");
const durationChipsEl = document.getElementById("duration-chips");
const neighborlyToggleEl = document.getElementById("popup-neighborly-toggle");

let popupState = null;
let activeTab = null;
let activeDomain = null;
let challengeTargetUrl = null;
let countdownTimer = null;

function formatRemaining(expiresAt) {
  const diffSec = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getMonogram(domain) {
  if (!domain) return "SB";
  return domain.slice(0, 2).toUpperCase();
}

function switchTab(tabName) {
  const isBlock = tabName === "block";
  tabBlockBtn.classList.toggle("is-active", isBlock);
  tabBlockBtn.setAttribute("aria-selected", String(isBlock));
  tabFocusBtn.classList.toggle("is-active", !isBlock);
  tabFocusBtn.setAttribute("aria-selected", String(!isBlock));
  panelBlock.hidden = !isBlock;
  panelFocus.hidden = isBlock;
}

async function detectActiveTabContext() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tabs?.[0] || null;
  activeDomain = null;
  challengeTargetUrl = null;

  if (!activeTab?.url) return;

  const challengeBase = chrome.runtime.getURL("challenge.html");
  if (activeTab.url.startsWith(challengeBase)) {
    challengeTargetUrl = extractTargetUrl(activeTab.url);
    activeDomain = extractDomainFromUrl(challengeTargetUrl);
  } else {
    activeDomain = extractDomainFromUrl(activeTab.url);
  }
}

function renderSiteHero() {
  if (!activeDomain) {
    siteFaviconEl.hidden = true;
    siteMonogramEl.hidden = false;
    siteMonogramEl.textContent = "SB";
    currentDomainEl.textContent = "Browser page";
    currentStatusEl.textContent = "Open any website to block or unblock it";
    currentStatusEl.className = "site-status";
    activePassBannerEl.hidden = true;
    toggleSiteBtn.disabled = true;
    toggleSiteBtn.classList.remove("is-unblock");
    toggleSiteLabelEl.textContent = "Unavailable on browser page";
    return;
  }

  toggleSiteBtn.disabled = false;
  const siteIcon = getSiteIconSources(activeDomain);
  const iconSrc =
    (activeTab?.favIconUrl && !challengeTargetUrl ? activeTab.favIconUrl : null) ||
    siteIcon.primary;

  if (iconSrc) {
    siteFaviconEl.src = iconSrc;
    siteFaviconEl.hidden = false;
    siteMonogramEl.hidden = true;
    siteFaviconEl.onerror = () => {
      if (siteIcon.primary && siteFaviconEl.src !== siteIcon.primary) {
        siteFaviconEl.src = siteIcon.primary;
        return;
      }
      siteFaviconEl.hidden = true;
      siteMonogramEl.hidden = false;
      siteMonogramEl.textContent = getMonogram(activeDomain);
    };
  } else {
    siteFaviconEl.hidden = true;
    siteMonogramEl.hidden = false;
    siteMonogramEl.textContent = getMonogram(activeDomain);
  }

  currentDomainEl.textContent = activeDomain;

  const siteEntry = popupState.settings.blockedSites.find((s) => s.domain === activeDomain);
  const isBlocked = Boolean(siteEntry && siteEntry.enabled);
  const pass = popupState.activePasses?.[activeDomain];
  const hasPass = Boolean(pass && pass.expiresAt > Date.now());

  if (isBlocked && hasPass) {
    currentStatusEl.textContent = "Unlocked temporarily";
    currentStatusEl.className = "site-status is-unlocked";
    activePassBannerEl.hidden = false;
    passCountdownEl.textContent = formatRemaining(pass.expiresAt);
    toggleSiteBtn.classList.add("is-unblock");
    toggleSiteLabelEl.textContent = "Unblock current site";
  } else if (isBlocked) {
    currentStatusEl.textContent = "Blocked";
    currentStatusEl.className = "site-status is-blocked";
    activePassBannerEl.hidden = true;
    toggleSiteBtn.classList.add("is-unblock");
    toggleSiteLabelEl.textContent = "Unblock current site";
  } else {
    currentStatusEl.textContent = "Not blocked";
    currentStatusEl.className = "site-status";
    activePassBannerEl.hidden = true;
    toggleSiteBtn.classList.remove("is-unblock");
    toggleSiteLabelEl.textContent = "Block current site";
  }
}

function buildMiniSiteLogo(domain) {
  const info = getSiteIconSources(domain);
  const wrap = document.createElement("span");
  wrap.className = `mini-site-logo${info.isBrandTile ? " is-brand" : ""}`;
  wrap.setAttribute("aria-hidden", "true");

  const mono = document.createElement("span");
  mono.className = "mini-site-logo-mono";
  mono.textContent = info.monogram;

  if (info.primary) {
    const img = document.createElement("img");
    img.alt = "";
    img.src = info.primary;
    mono.hidden = true;
    img.onerror = () => {
      img.remove();
      wrap.classList.remove("is-brand");
      mono.hidden = false;
    };
    wrap.append(img, mono);
  } else {
    wrap.append(mono);
  }
  return wrap;
}

function renderSiteDrawer() {
  drawerSiteListEl.innerHTML = "";
  const sites = popupState.settings.blockedSites || [];

  for (const site of sites) {
    const li = document.createElement("li");
    li.className = "drawer-site-item";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = site.enabled;
    checkbox.addEventListener("change", async () => {
      if (checkbox.checked) {
        const granted = await chrome.permissions.request({
          origins: domainToMatchPatterns(site.domain)
        });
        if (!granted) {
          checkbox.checked = false;
          return;
        }
      }
      const nextSites = popupState.settings.blockedSites.map((s) =>
        s.domain === site.domain ? { ...s, enabled: checkbox.checked } : s
      );
      await saveSettings({ blockedSites: nextSites });
      await chrome.runtime.sendMessage({
        type: "SYNC_SITES",
        addedDomains: checkbox.checked ? [site.domain] : [],
        removedDomains: checkbox.checked ? [] : [site.domain]
      });
      await refreshState();
    });

    const logo = buildMiniSiteLogo(site.domain);
    const span = document.createElement("span");
    span.className = "drawer-site-name";
    span.textContent = site.domain;

    label.append(checkbox, logo, span);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-site-btn";
    removeBtn.textContent = "×";
    removeBtn.title = `Remove ${site.domain}`;
    removeBtn.addEventListener("click", async () => {
      const nextSites = popupState.settings.blockedSites.filter((s) => s.domain !== site.domain);
      await saveSettings({ blockedSites: nextSites });
      await chrome.runtime.sendMessage({
        type: "SYNC_SITES",
        removedDomains: [site.domain]
      });
      await refreshState();
    });

    li.append(label, removeBtn);
    drawerSiteListEl.append(li);
  }
}

function renderFocusTab() {
  const passes = Object.entries(popupState.activePasses || {}).filter(
    ([, pass]) => pass && pass.expiresAt > Date.now()
  );

  if (focusPassBadgeEl) {
    focusPassBadgeEl.hidden = passes.length === 0;
    focusPassBadgeEl.textContent = String(passes.length);
  }

  activePassesListEl.innerHTML = "";
  if (passes.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-passes";
    empty.textContent = "All blocked sites are locked right now.";
    activePassesListEl.append(empty);
  } else {
    for (const [domain, pass] of passes) {
      const row = document.createElement("div");
      row.className = "active-pass-row";

      const left = document.createElement("div");
      left.className = "active-pass-left";

      const logo = buildMiniSiteLogo(domain);
      const infoWrap = document.createElement("div");

      const name = document.createElement("div");
      name.className = "active-pass-domain";
      name.textContent = domain;

      const timer = document.createElement("div");
      timer.className = "active-pass-time";
      timer.dataset.expiresAt = String(pass.expiresAt);
      timer.textContent = `${formatRemaining(pass.expiresAt)} left`;

      infoWrap.append(name, timer);
      left.append(logo, infoWrap);

      const lockBtn = document.createElement("button");
      lockBtn.type = "button";
      lockBtn.className = "lock-btn";
      lockBtn.textContent = "Lock now";
      lockBtn.addEventListener("click", async () => {
        await chrome.runtime.sendMessage({ type: "LOCK_NOW", domain });
        await refreshState();
      });

      row.append(left, lockBtn);
      activePassesListEl.append(row);
    }
  }

  const currentDuration = popupState.settings.passDurationMinutes;
  for (const chip of durationChipsEl.querySelectorAll(".chip-btn")) {
    chip.classList.toggle("is-selected", Number(chip.dataset.minutes) === currentDuration);
  }

  neighborlyToggleEl.checked = Boolean(popupState.settings.neighborlyEnabled);
}

function startCountdownTicker() {
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    if (!popupState) return;
    if (activeDomain && popupState.activePasses?.[activeDomain]) {
      const pass = popupState.activePasses[activeDomain];
      if (pass.expiresAt <= Date.now()) {
        refreshState();
        return;
      }
      passCountdownEl.textContent = formatRemaining(pass.expiresAt);
    }
    for (const el of activePassesListEl.querySelectorAll("[data-expires-at]")) {
      const exp = Number(el.dataset.expiresAt);
      if (exp <= Date.now()) {
        refreshState();
        return;
      }
      el.textContent = `${formatRemaining(exp)} left`;
    }
  }, 1000);
}

async function refreshState() {
  const res = await chrome.runtime.sendMessage({ type: "GET_POPUP_STATE" });
  if (!res?.ok) return;
  popupState = res;
  renderSiteHero();
  renderSiteDrawer();
  renderFocusTab();
}

tabBlockBtn.addEventListener("click", () => switchTab("block"));
tabFocusBtn.addEventListener("click", () => switchTab("focus"));

openOptionsBtn.addEventListener("click", () => chrome.runtime.openOptionsPage());
focusSettingsBtn.addEventListener("click", () => chrome.runtime.openOptionsPage());

changeSitesBtn.addEventListener("click", () => {
  inlineDrawerEl.hidden = !inlineDrawerEl.hidden;
  changeSitesBtn.setAttribute("aria-expanded", String(!inlineDrawerEl.hidden));
  if (!inlineDrawerEl.hidden) {
    addSiteInputEl.focus();
  }
});

addSiteFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  drawerErrorEl.hidden = true;
  const domain = normalizeDomain(addSiteInputEl.value);
  if (!domain) {
    drawerErrorEl.textContent = "Enter a valid domain like x.com or reddit.com";
    drawerErrorEl.hidden = false;
    return;
  }

  // Request optional host permission directly inside user gesture.
  const granted = await chrome.permissions.request({
    origins: domainToMatchPatterns(domain)
  });
  if (!granted) {
    drawerErrorEl.textContent = `Permission needed to block ${domain}.`;
    drawerErrorEl.hidden = false;
    return;
  }

  const existing = popupState.settings.blockedSites.find((s) => s.domain === domain);
  const nextSites = existing
    ? popupState.settings.blockedSites.map((s) =>
        s.domain === domain ? { ...s, enabled: true } : s
      )
    : [...popupState.settings.blockedSites, { domain, enabled: true }];

  await saveSettings({ blockedSites: nextSites });
  await chrome.runtime.sendMessage({ type: "SYNC_SITES", addedDomains: [domain] });
  addSiteInputEl.value = "";
  await refreshState();
});

toggleSiteBtn.addEventListener("click", async () => {
  if (!activeDomain || !popupState) return;
  const existing = popupState.settings.blockedSites.find((s) => s.domain === activeDomain);
  const isBlocked = Boolean(existing && existing.enabled);

  if (isBlocked) {
    const nextSites = popupState.settings.blockedSites.map((s) =>
      s.domain === activeDomain ? { ...s, enabled: false } : s
    );
    await saveSettings({ blockedSites: nextSites });
    await chrome.runtime.sendMessage({
      type: "SYNC_SITES",
      removedDomains: [activeDomain]
    });
    if (challengeTargetUrl && activeTab?.id) {
      await chrome.tabs.update(activeTab.id, { url: challengeTargetUrl });
    }
    await refreshState();
    return;
  }

  // Blocking current site: request host permission in user gesture first.
  const granted = await chrome.permissions.request({
    origins: domainToMatchPatterns(activeDomain)
  });
  if (!granted) return;

  const nextSites = existing
    ? popupState.settings.blockedSites.map((s) =>
        s.domain === activeDomain ? { ...s, enabled: true } : s
      )
    : [...popupState.settings.blockedSites, { domain: activeDomain, enabled: true }];

  await saveSettings({ blockedSites: nextSites });
  await chrome.runtime.sendMessage({
    type: "SYNC_SITES",
    addedDomains: [activeDomain]
  });
  window.close();
});

lockCurrentBtn.addEventListener("click", async () => {
  if (!activeDomain) return;
  await chrome.runtime.sendMessage({ type: "LOCK_NOW", domain: activeDomain });
  window.close();
});

durationChipsEl.addEventListener("click", async (e) => {
  const btn = e.target.closest(".chip-btn");
  if (!btn) return;
  const minutes = Number(btn.dataset.minutes);
  await saveSettings({ passDurationMinutes: minutes });
  await refreshState();
});

neighborlyToggleEl.addEventListener("change", async () => {
  await saveSettings({ neighborlyEnabled: neighborlyToggleEl.checked });
  await refreshState();
});

(async () => {
  await detectActiveTabContext();
  await refreshState();
  startCountdownTicker();
})();
