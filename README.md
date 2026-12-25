# Cadence product site

This public repository contains the static product site and public release assets for Cadence.

The application source remains in a separate private repository. Changes pushed to main deploy through GitHub Pages.

The site is one static page: `index.html`, `styles.css` and `script.js`, with no build step. The script only adds the phone menu, opens a help answer when its link is shared, puts a Play button on the video, and plays the 1.10 waveform once. The page reads and works the same without it.

## Checks

- `node --test tests/*.test.mjs` checks the verse, download links, retired content, anchors, local files, footer, social image and color contrast.
- `node tests/browser-check.mjs` renders the page at six sizes, with reduced motion and with JavaScript off. It needs Playwright and Chrome. Set `PLAYWRIGHT_MODULE` to Playwright's `index.mjs` if it isn't installed here. Screenshots go to `.superpowers/qa`.
- `node scripts/render-social.mjs` rebuilds `assets/cadence-site-social.png` from the hero.

Files in `assets/` are never removed, so old social cards and shared image links keep loading.
