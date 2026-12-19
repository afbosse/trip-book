# Trip book

A personal travel planner for phone and desktop. Plain HTML, CSS and JavaScript: no build step, no dependencies.

- **Plan**: day-by-day itinerary, a "Next up" card while travelling, lunch and dinner slots with restaurant ideas, and "Add activity" for each day.
- **Timeline**: each day as a Gantt-style chart, with the buffer between bookings and flags for tight or overlapping connections. Minimum buffers are set in Settings.
- **Bookings**: flights, trains, hotels, car rentals and more, on boarding-pass style cards with confirmation numbers you can copy.
- **Packing**: a checklist built from ready-made lists, or from your own saved lists.
- **Import**: a JSON file, or a prompt you can give any AI to turn confirmation emails into that file.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell and all CSS |
| `logic.js` | Pure logic (dates, itinerary, timeline, buffers, import, prompts). No DOM. Loaded as `window.TB` in the page, `require()`d by the tests |
| `app.js` | Screens, storage and events |
| `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | Home-screen install: name, full-screen mode and the orange plane icon. `icon.svg` is the source for the PNGs |
| `sw.js` | Offline copy (service worker). Registered only outside Claude, i.e. on GitHub Pages |
| `tests/logic.test.js` | Unit tests for `logic.js` |
| `tests/e2e.js` | Browser test in Playwright: drives the whole app, locally and with a fake Claude runtime |

## Two ways it runs

**Inside Claude (as an artifact).** Data is saved to the artifact's database in your Claude account and syncs between devices. Gmail import, and restaurant ideas from Claude with a web search, are available.

**Anywhere else (for example GitHub Pages).** When `window.claude` is missing, the app saves to this browser's `localStorage` (key `tripbook:v1`). Gmail import and Claude restaurant ideas are hidden. The Google Maps search for restaurants, file import and the AI prompt still work. Use **Settings → Copy a backup** to move data between browsers.

### Publish on GitHub Pages

Repository **Settings → Pages → Build and deployment → Deploy from a branch**, choose `main` and `/ (root)`. The app is then at `https://<user>.github.io/<repo>/`. On the phone, open it and use **Add to Home Screen**.

**Add to Home Screen** (iPhone: Safari Share → Add to Home Screen; Android: Chrome ⋮ → Add to Home screen) gives a "Trip book" icon that opens full-screen with no browser bars. A copy added before the icon existed keeps its old look: delete it and add it again.

### Offline

After the first visit the app opens with no connection (airplane mode, roaming without data). `sw.js` works like this:

- **Online:** the files come from the network, so a new version shows up the next time you open the app. It never holds you on an old copy.
- **Slow or no connection:** if the network hasn't answered within 3 seconds, or fails, the saved copy opens. After one timeout it stops waiting for the next 30 seconds, so a hung connection costs 3 seconds in total, not 3 per file.
- **Fonts** are saved the first time they load.
- Your trips live in the browser's `localStorage`, so they are there offline whatever the service worker does.
- If you add a file the page needs, add it to `CORE` in `sw.js` and change `CACHE`. The browser test fails if a file the page loads is missing from `CORE`.

Gmail import and Claude restaurant ideas need Claude, and the artifact itself needs a connection. Only this GitHub Pages copy works offline.

> Data saved on GitHub Pages stays in that phone's browser only. It is not shared with the Claude artifact's data. Copy a backup from one and import it into the other.

## Tests

```bash
node --test tests/logic.test.js
```

```bash
npm install playwright && node tests/e2e.js
```

`tests/e2e.js` takes optional `FONTS_DIR` (a folder of Barlow `.woff2` files) and `SHOTS_DIR` (where screenshots go, default `tests/shots`).

## Data format

Dates are `YYYY-MM-DD` and times `YYYY-MM-DDTHH:MM`, in local time at that place (no time-zone conversion). The import format is shown in full under **Import → Prompt for any AI**.
