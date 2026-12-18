import { createController } from "./lib/controller.js";

const controller = createController(chrome);

chrome.runtime.onInstalled.addListener(() => {
  controller.handleInstalled();
});

chrome.runtime.onStartup.addListener(() => {
  controller.handleStartup();
});

chrome.alarms.onAlarm.addListener(() => {
  controller.enforceExpiredPasses();
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await controller.enforceExpiredPasses();
  if (typeof activeInfo?.tabId === "number" && chrome.tabs?.get) {
    try {
      const tab = await chrome.tabs.get(activeInfo.tabId);
      if (tab?.url) {
        await controller.injectOverlayOnTab(tab.id, tab.url);
      }
    } catch {
      // ignore closed or restricted tabs
    }
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading" || changeInfo.url) {
    controller.enforceExpiredPasses();
  }
  if (changeInfo.status === "complete" && tab?.url) {
    controller.injectOverlayOnTab(tabId, tab.url);
  }
});

if (chrome.windows?.onFocusChanged) {
  chrome.windows.onFocusChanged.addListener((windowId) => {
    if (windowId !== chrome.windows.WINDOW_ID_NONE) {
      controller.enforceExpiredPasses();
    }
  });
}

if (chrome.idle?.onStateChanged) {
  chrome.idle.onStateChanged.addListener((newState) => {
    if (newState === "active") {
      controller.enforceExpiredPasses();
    }
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  controller
    .handleMessage(message)
    .then((res) => sendResponse(res))
    .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
  return true;
});
