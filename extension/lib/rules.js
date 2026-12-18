import { domainToRegexFilter, normalizeDomain } from "./domains.js";

export const BLOCK_RULE_ID_BASE = 1000;
export const ALLOW_RULE_ID_BASE = 2000;

/**
 * Build priority-1 declarativeNetRequest dynamic redirect rules for all enabled blocked domains.
 * Uses regexSubstitution with \0 so the full original URL (including Reel path, query, fragment)
 * is passed to challenge.html?target=...
 */
export function buildDynamicBlockRules(blockedSites, challengeBaseUrl) {
  const enabledDomains = [];
  const seen = new Set();

  for (const site of blockedSites || []) {
    if (!site || !site.enabled) continue;
    const domain = normalizeDomain(site.domain);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    enabledDomains.push(domain);
  }

  return enabledDomains.map((domain, index) => ({
    id: BLOCK_RULE_ID_BASE + index,
    priority: 1,
    action: {
      type: "redirect",
      redirect: {
        regexSubstitution: `${challengeBaseUrl}?target=\\0`
      }
    },
    condition: {
      regexFilter: domainToRegexFilter(domain),
      isUrlFilterCaseSensitive: false,
      resourceTypes: ["main_frame"]
    }
  }));
}

/**
 * Build priority-10 declarativeNetRequest session allow rules for enabled blocked domains
 * whose pass has not yet expired at `now`.
 */
export function buildSessionAllowRules(activePasses, blockedSites, now = Date.now()) {
  const enabledSet = new Set();
  for (const site of blockedSites || []) {
    if (!site || !site.enabled) continue;
    const domain = normalizeDomain(site.domain);
    if (domain) enabledSet.add(domain);
  }

  const activeDomains = Object.entries(activePasses || {})
    .filter(([domain, pass]) => {
      const normalized = normalizeDomain(domain);
      return (
        normalized &&
        enabledSet.has(normalized) &&
        pass &&
        typeof pass.expiresAt === "number" &&
        pass.expiresAt > now
      );
    })
    .map(([domain]) => normalizeDomain(domain))
    .sort();

  return activeDomains.map((domain, index) => ({
    id: ALLOW_RULE_ID_BASE + index,
    priority: 10,
    action: {
      type: "allow"
    },
    condition: {
      regexFilter: domainToRegexFilter(domain),
      isUrlFilterCaseSensitive: false,
      resourceTypes: ["main_frame"]
    }
  }));
}
