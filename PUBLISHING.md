# Publishing Social Block (Free & Paid Store Options)

Run the packaging command to generate the extension ZIP and the optional scene pack.

```bash
npm run package
```

This runs the tests and static checks, then writes `dist/social-block-v<version>.zip` using the version in `extension/manifest.json`. Generate the listing images on macOS with `node scripts/generate-store-assets.mjs`. The output is in `dist/store-assets/`.

---

## Option 1: Microsoft Edge Add-ons (**Free — \$0**)

Microsoft Edge Add-ons charges **no developer registration fee** and installs cleanly on Microsoft Edge.

1. Go to [Microsoft Partner Center — Edge Add-ons](https://partner.microsoft.com/dashboard/microsoftedge/overview) and sign in with a free Microsoft account.
2. Click **Create new extension**.
3. Upload the packaged ZIP from `dist/`.
4. Fill in **Properties & Listing**:
   - **Category**: Productivity
   - The store reads the short description from `extension/manifest.json`.
   - **Privacy Policy URL**: `https://github.com/ideepankarsharma2003/social-block/blob/main/PRIVACY.md`
5. **Permission justifications** (paste when prompted):
   - `declarativeNetRequestWithHostAccess`: Redirects navigations for user-selected social sites (e.g. `instagram.com`) to the local challenge screen until a timed pass is granted.
   - `storage`: Stores user preferences, custom cards, and temporary session pass expiry locally in the browser.
   - `alarms`: Enforces pass expiration and updates the toolbar countdown badge.
   - `activeTab`: Shows the current tab's domain and block status when the user opens the toolbar popup.
   - `idle`: Re-checks expired passes after laptop sleep or wake.
   - `favicon`: Reads cached site icons locally from the browser (`/_favicon/`) to display blocked-site badges on the meme overlay without making network requests.
   - `scripting`: Injects the floating live countdown pill onto unlocked blocked-site tabs so users can always see minutes remaining and lock early in one click.
6. Submit for review (typically 1–5 business days).

---

## Option 2: Chrome Web Store (\$5 one-time registration fee)

1. Go to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time \$5 Google registration fee).
2. Open the existing listing to update it, or choose **New Item** for a first submission. Upload the packaged ZIP from `dist/`.
3. Under **Privacy practices**:
   - **Single purpose**: *“Put a short meme-dialogue pause before distracting social media feeds and enforce timed passes.”*
   - Disclose optional browser voice under **Personal communications**. If the user opts in, their browser's speech provider may process audio online. The developers receive no recordings, transcripts, or analytics.
   - Paste the permission justifications from Option 1 above.
   - Link your public `PRIVACY.md` URL.
4. Add screenshots (1280×800) of the Challenge Gate, Popup, and Settings page, then submit for review.

---

## Option 3: Free Open-Source Distribution (GitHub Releases)

If you want to distribute completely free with zero store gates:
1. Tag the commit that matches the packaged code using the manifest version, such as `v1.11.0`.
2. Attach the versioned ZIP and `social-block-scenes-v<version>.json` from `dist/` to the GitHub release.
3. Users can download and unzip it, then open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, and select the folder containing `manifest.json` with **Load unpacked**.

---

## Release artwork

Version 1.11.0 includes [40 film and TV images](docs/scene-sources.md) in the ZIP and optional import pack. Before distribution, check image rights for the new Hollywood and TV templates, check the GIF and video links and update listing screenshots. Earlier versions ignore the new link and language fields on import.
