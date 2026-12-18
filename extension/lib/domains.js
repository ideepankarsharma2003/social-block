const HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/**
 * Normalize a user-supplied domain or URL string into a lowercase hostname
 * without protocol, port, path, query, hash, or leading "www.".
 * Returns null if invalid.
 */
export function normalizeDomain(input) {
  if (typeof input !== "string") return null;
  let value = input.trim().toLowerCase();
  if (!value) return null;

  // Strip scheme if present; otherwise prepend https:// to leverage URL parsing safely.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
      }
      value = parsed.hostname;
    } catch {
      return null;
    }
  } else {
    // Remove path, query, hash, and port from bare domain input.
    value = value.split(/[/?#]/)[0];
    value = value.replace(/:\d+$/, "");
  }

  value = value.replace(/^www\./, "").replace(/\.$/, "");
  if (!value || value.length > 253) return null;
  if (!HOSTNAME_RE.test(value)) return null;
  return value;
}

/** Escape regex metacharacters for RE2-compatible declarativeNetRequest filters. */
export function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Build an RE2-safe regexFilter matching root domain and any subdomain
 * over http or https, with optional port and path/query/hash.
 */
export function domainToRegexFilter(domain) {
  const normalized = normalizeDomain(domain);
  if (!normalized) {
    throw new Error(`Invalid domain for regexFilter: ${domain}`);
  }
  return `^https?://([^/?#]*\\.)?${escapeRegex(normalized)}(:[0-9]+)?([/?#].*)?$`;
}

/** Build Chrome match patterns covering root domain and all subdomains. */
export function domainToMatchPatterns(domain) {
  const normalized = normalizeDomain(domain);
  if (!normalized) {
    throw new Error(`Invalid domain for match patterns: ${domain}`);
  }
  return [`*://*.${normalized}/*`];
}

/** Return true if hostname equals domain or is a subdomain of domain. */
export function hostMatchesDomain(hostname, domain) {
  if (typeof hostname !== "string" || typeof domain !== "string") return false;
  const h = hostname.trim().toLowerCase().replace(/\.$/, "");
  const d = domain.trim().toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  if (!h || !d) return false;
  return h === d || h.endsWith(`.${d}`);
}

/** Return true only for valid http:// or https:// URLs. */
export function isValidHttpUrl(url) {
  if (typeof url !== "string" || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Extract the target URL from a challenge.html href.
 * DNR regexSubstitution appends the raw matched URL unencoded after "?target=",
 * which may contain "&" query parameters or "#" fragments. Extracting the raw
 * substring after "?target=" preserves the full original Reel/post URL.
 */
export function extractTargetUrl(pageHref) {
  if (typeof pageHref !== "string") return null;
  const marker = "?target=";
  const idx = pageHref.indexOf(marker);
  if (idx === -1) return null;

  let raw = pageHref.slice(idx + marker.length);
  if (!raw) return null;

  if (/^https?%3a/i.test(raw)) {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      return null;
    }
  }

  return isValidHttpUrl(raw) ? raw.trim() : null;
}

/** Extract normalized hostname (without leading www.) from an http(s) URL. */
export function extractDomainFromUrl(url) {
  if (!isValidHttpUrl(url)) return null;
  try {
    const parsed = new URL(url);
    return normalizeDomain(parsed.hostname);
  } catch {
    return null;
  }
}

/** Build the extension challenge URL pointing to a specific original URL. */
export function buildChallengeUrl(extensionChallengeBaseUrl, targetUrl) {
  return `${extensionChallengeBaseUrl}?target=${encodeURIComponent(targetUrl)}`;
}

/** Friendly display name for prompts (e.g. "instagram.com" -> "instagram"). */
export function formatSitePromptName(domain) {
  if (!domain) return "this site";
  if (domain === "instagram.com") return "instagram";
  return domain;
}
