# JobMap — VS Code Starter

A map-first personal job search tracker built with HTML, CSS, JavaScript and Leaflet.

## Run it in VS Code
1. Extract this ZIP file.
2. Open the `jobmap-vscode` folder in VS Code.
3. Install the **Live Server** extension (Ritwick Dey).
4. Right-click `index.html` → **Open with Live Server**.

You can also run a simple local server from the folder:
```bash
python -m http.server 5500
```
Then open `http://localhost:5500`.

## Features
- Interactive OpenStreetMap map centered on Tiruchirappalli.
- Search city/area using OpenStreetMap Nominatim.
- Discover possible nearby IT companies using Overpass API.
- Add, edit and delete company records.
- Status colors: Saved, Visited, Resume sent, Applied, Interview, Rejected, Offer.
- Search and filter companies.
- Dashboard, follow-up reminders and CSV export.
- Data persists in browser `localStorage`.

## Important limitations
- This is a front-end MVP, not yet a production SaaS.
- Data is saved only in the current browser/device. It is not synced or backed up to the cloud.
- Company discovery depends on OpenStreetMap community data. It can be incomplete or inaccurate; verify details before visiting or applying.
- Nominatim and Overpass are public community services with usage policies and rate limits. Do not send frequent automated requests or treat them as a guaranteed production backend.
- For a public multi-user product, add authentication, a database (e.g. Supabase), server-side API handling, rate limiting, privacy controls and a proper company-data provider.
- The initial map coordinates are a default for Trichy; use search or browser location to move the map.

## Project files
- `index.html` — page structure
- `style.css` — responsive design
- `app.js` — map, company tracker, local storage and discovery logic
