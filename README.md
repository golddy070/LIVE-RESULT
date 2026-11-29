# LIVE RESULT

Mobile-first public website prototype for liveresult.in.

## Current frontend stage

- Bright theme by default, with a persistent dark-theme toggle.
- Centered LIVE RESULT title and language selector (English, Hindi, Marathi).
- Circular quick-navigation menu around the animated hamburger.
- Announcement area is hidden unless content is activated later.
- LIVE UPDATE rows and a vertical All Market Results list.
- Each market headline stays centered; its smaller CHART button sits at the far right of the same headline row; the result is centered below.
- Two silent, tap-to-spin roulette wheels: single digit (0–9) and double digit (00–99).
- One-image cartoon area, text-only blog list, and contact/footer placeholders.

## Important limitations

This is still a static frontend prototype. Market results are placeholders and are not connected to a verified live data source. WhatsApp, YouTube, contact details, announcement content, cartoon uploads, and blog publishing are not connected to an admin system yet. Individual chart history and its date controls are intentionally left for a later design step.

Do not treat placeholder values or messages as real market information. Before production, connect secure server-side administrator authentication, a central database, audit history, backups, and verified data-entry workflows. Do not put secret keys in browser JavaScript.

## Run

Open `index.html` in a browser, or publish the repository with GitHub Pages for a temporary preview.
