import { hostMatchesDomain, normalizeDomain } from "./domains.js";

function svgUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const BRAND_ICON_SVGS = {
  "instagram.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <defs>
        <radialGradient id="ig" cx="28%" cy="98%" r="125%">
          <stop offset="0%" stop-color="#ffd600"/>
          <stop offset="28%" stop-color="#ff7a00"/>
          <stop offset="56%" stop-color="#ff0069"/>
          <stop offset="82%" stop-color="#d300c5"/>
          <stop offset="100%" stop-color="#7638fa"/>
        </radialGradient>
      </defs>
      <rect width="128" height="128" rx="30" fill="url(#ig)"/>
      <rect x="26" y="26" width="76" height="76" rx="22" fill="none" stroke="#ffffff" stroke-width="8.5"/>
      <circle cx="64" cy="64" r="19" fill="none" stroke="#ffffff" stroke-width="8.5"/>
      <circle cx="88" cy="40" r="5.5" fill="#ffffff"/>
    </svg>
  `),
  "x.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#101113"/>
      <path d="M74.6 56.8L101 26h-6.3L71.8 52.7 53.5 26H32.2l27.7 40.3L32.2 98.5h6.3l24.2-28.2 19.3 28.2h21.3L74.6 56.8zm-8.6 10l-2.8-4-22.4-32.1h9.7l18.1 25.9 2.8 4 23.5 33.6h-9.7L66 66.8z" fill="#ffffff"/>
    </svg>
  `),
  "twitter.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#101113"/>
      <path d="M74.6 56.8L101 26h-6.3L71.8 52.7 53.5 26H32.2l27.7 40.3L32.2 98.5h6.3l24.2-28.2 19.3 28.2h21.3L74.6 56.8zm-8.6 10l-2.8-4-22.4-32.1h9.7l18.1 25.9 2.8 4 23.5 33.6h-9.7L66 66.8z" fill="#ffffff"/>
    </svg>
  `),
  "youtube.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#ff0033"/>
      <rect x="20" y="34" width="88" height="60" rx="18" fill="#ffffff"/>
      <polygon points="55,48 82,64 55,80" fill="#ff0033"/>
    </svg>
  `),
  "reddit.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#ff4500"/>
      <circle cx="64" cy="70" r="28" fill="#ffffff"/>
      <circle cx="40" cy="56" r="8" fill="#ffffff"/>
      <circle cx="88" cy="56" r="8" fill="#ffffff"/>
      <path d="M64 42l8-18 16 4" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="91" cy="29" r="6" fill="#ffffff"/>
      <circle cx="53" cy="67" r="4.8" fill="#ff4500"/>
      <circle cx="75" cy="67" r="4.8" fill="#ff4500"/>
      <path d="M51 80c4 5 22 5 26 0" fill="none" stroke="#ff4500" stroke-width="4.5" stroke-linecap="round"/>
    </svg>
  `),
  "tiktok.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#0f1014"/>
      <path d="M77 28v47a18 18 0 1 1-14-17.6V45a30 30 0 1 0 26 29.7V50c6 5 14 8 22 8V46c-12 0-21-8-22-18H77z" fill="#25f4ee" transform="translate(-3,-2)"/>
      <path d="M77 28v47a18 18 0 1 1-14-17.6V45a30 30 0 1 0 26 29.7V50c6 5 14 8 22 8V46c-12 0-21-8-22-18H77z" fill="#fe2c55" transform="translate(3,2)"/>
      <path d="M77 28v47a18 18 0 1 1-14-17.6V45a30 30 0 1 0 26 29.7V50c6 5 14 8 22 8V46c-12 0-21-8-22-18H77z" fill="#ffffff"/>
    </svg>
  `),
  "facebook.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#1877f2"/>
      <path d="M75 108V70h13l2-15H75v-9.5c0-4.4 1.3-7.5 7.6-7.5H91V24.5c-1.5-.2-6.7-.5-12.7-.5-12.6 0-21.3 7.7-21.3 21.8V55H43v15h14v38h18z" fill="#ffffff"/>
    </svg>
  `),
  "threads.net": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#111214"/>
      <path d="M64 26c-22 0-37 15-37 38s14 38 37 38c14 0 24-5 30-13l-8-6c-4 6-12 9-22 9-16 0-26-10-26-28s10-28 26-28c14 0 24 8 25 22 0 9-4 15-11 15-4 0-6-3-6-8V46H61v6c-3-4-8-6-13-6-10 0-17 8-17 18s7 18 17 18c6 0 11-3 14-7 2 5 7 8 13 8 12 0 20-10 20-25 0-20-14-32-35-32zm-15 47c-5 0-9-4-9-9s4-9 9-9 9 4 9 9-4 9-9 9z" fill="#ffffff"/>
    </svg>
  `),
  "linkedin.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#0a66c2"/>
      <circle cx="38" cy="40" r="8" fill="#ffffff"/>
      <rect x="31" y="54" width="14" height="44" rx="3" fill="#ffffff"/>
      <path d="M57 54h13v6.5c2.6-4.4 7.4-7.5 14.5-7.5 11.4 0 18.5 7.5 18.5 20.5V98H89V76.5c0-6.8-2.8-11-8.8-11-6 0-9.2 4.3-9.2 11V98H57V54z" fill="#ffffff"/>
    </svg>
  `),
  "twitch.tv": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#9146ff"/>
      <path d="M36 28l-8 14v56h18v12l12-12h16l26-26V28H36zm56 41L79 82H62L50 94V82H38V38h54v31z" fill="#ffffff"/>
      <rect x="74" y="48" width="7" height="19" rx="2" fill="#ffffff"/>
      <rect x="57" y="48" width="7" height="19" rx="2" fill="#ffffff"/>
    </svg>
  `),
  "pinterest.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#e60023"/>
      <path d="M64 26c-21 0-36 14-36 33 0 12 6 20 13 23 1.5.7 2.8 0 3.2-1.6.4-1.3 1.3-5.2 1.7-6.8.4-1.6.2-2.2-1-3.6-2.8-3.2-4.6-7.4-4.6-13.2 0-12.7 9.6-24 25-24 13.7 0 21.3 8.4 21.3 19.6 0 14.8-6.6 27.3-16.3 27.3-5.4 0-9.4-4.4-8.1-9.9 1.5-6.5 4.5-13.5 4.5-18.2 0-4.2-2.3-7.7-7-7.7-5.5 0-9.9 5.7-9.9 13.3 0 4.8 1.6 8.1 1.6 8.1L42 97c-1.5 6.4-.2 14.2-.1 15 .1.5.7.6 1 .2.5-.6 6.2-7.7 8.1-14.7.6-2 3.3-12.7 3.3-12.7 1.7 3.2 6.6 6 11.8 6 15.5 0 26-14.1 26-33C92 40 81 26 64 26z" fill="#ffffff"/>
    </svg>
  `),
  "snapchat.com": svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="30" fill="#fffc00"/>
      <path d="M64 28c-14 0-24 10-24 25v7c-3 1-6 0-7 2-1 2 2 5 6 6-1 6-8 14-16 17-2 1-2 4 1 5 5 2 10 3 13 6 2 3 4 5 9 5 4 0 8-3 18-3s14 3 18 3c5 0 7-2 9-5 3-3 8-4 13-6 3-1 3-4 1-5-8-3-15-11-16-17 4-1 7-4 6-6-1-2-4-1-7-2v-7c0-15-10-25-24-25z" fill="#ffffff" stroke="#111111" stroke-width="5" stroke-linejoin="round"/>
    </svg>
  `)
};

/**
 * Resolve crisp icon sources for a blocked domain:
 * - Returns a built-in macOS-squircle brand SVG if recognized (100% offline & crisp)
 * - Otherwise uses the browser's local `/_favicon/` cache + domain monogram fallback
 */
export function getSiteIconSources(rawDomain, chromeApi = globalThis.chrome) {
  const domain = normalizeDomain(rawDomain);
  if (!domain) {
    return { primary: null, monogram: "SB", isBrandTile: false };
  }

  for (const [brandDomain, uri] of Object.entries(BRAND_ICON_SVGS)) {
    if (hostMatchesDomain(domain, brandDomain)) {
      return {
        primary: uri,
        monogram: domain.slice(0, 2).toUpperCase(),
        isBrandTile: true
      };
    }
  }

  const faviconUrl =
    typeof chromeApi?.runtime?.getURL === "function"
      ? chromeApi.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(`https://${domain}`)}&size=64`)
      : null;

  return {
    primary: faviconUrl,
    monogram: domain.slice(0, 2).toUpperCase(),
    isBrandTile: false
  };
}

/**
 * Order blocked domains for the macOS-style overlay stack:
 * - Always places `currentDomain` first (frontmost / on top)
 * - Deduplicates and preserves remaining enabled blocked domains behind it
 */
export function orderOverlayDomains(blockedDomains = [], currentDomain = null) {
  const normalizedCurrent = normalizeDomain(currentDomain);
  const seen = new Set();
  const rest = [];

  for (const raw of Array.isArray(blockedDomains) ? blockedDomains : []) {
    const d = normalizeDomain(raw);
    if (!d || seen.has(d)) continue;
    seen.add(d);
    if (d !== normalizedCurrent) {
      rest.push(d);
    }
  }

  return normalizedCurrent ? [normalizedCurrent, ...rest] : rest;
}
