# SkyCast – Weather Dashboard

**Assignment:** Task 04 – Asynchronous JavaScript & RESTful APIs  
**Repository:** `task-04-weather-dashboard`  
**Developer:** Tushar Shinde  
**Tutorial Reference:** https://youtu.be/Yp9KIcSKTNo?si=kosNnzaJovQdtkcM *(Built directly from the full specification requirements; no false claim is made of having watched the external video.)*

---

## Project Overview

**SkyCast** is a modern, responsive weather dashboard built entirely with **HTML5, CSS3, and Vanilla JavaScript (ES Modules)**—without any frontend frameworks, CSS libraries, or external HTTP clients. It integrates with two public **Open-Meteo REST APIs** to search cities worldwide, resolve geographic coordinates, and display current model-based weather conditions, atmospheric metrics, an upcoming 24-hour temperature curve, and a 7-day forecast.

> **Important Note:** SkyCast requires an active internet connection to retrieve live weather information. All weather readings provided by Open-Meteo are **model-based atmospheric estimates**, not direct live weather-station measurements, and may differ slightly from local thermometer or station observations.

---

## Technology Stack

- **HTML5**: Semantic landmarks (`<header>`, `<main>`, `<section>`, `<footer>`), accessible form labels, and `aria-live` status announcements.
- **CSS3**: CSS Custom Properties for Light and Dark themes, CSS Grid for dashboard & metric layouts, Flexbox for header/search/hourly alignments, tabular numerals (`font-variant-numeric: tabular-nums`), and `prefers-reduced-motion` support.
- **Vanilla JavaScript (ES Modules)**: Native `fetch()`, `async/await`, JavaScript Promises, `AbortController`, `URLSearchParams`, `Intl.DateTimeFormat`, HTML5 `<canvas>`, and `localStorage`.

---

## Key Features

- **City Search & Multi-Match Resolution**: Trims whitespace, validates inputs before sending requests, safely encodes query parameters, and lets users select the intended city when multiple locations share the same name (e.g., *London, UK* vs. *London, Canada*).
- **Current Weather Card**: City name, administrative region, country, live wall-clock time in the **selected city's timezone**, weather condition description & day/night SVG icon, current temperature, feels-like temperature, daily high/low, and coordinates.
- **8 Atmospheric Metric Cards**: Humidity, Wind Speed, Wind Direction (16-point compass + degrees), Feels Like, Atmospheric Pressure, Precipitation, Cloud Cover, and local Sunrise & Sunset times.
- **Upcoming 24-Hour Forecast**: Filters strictly upcoming hours relative to the API's `current.time` timestamp and renders both an interactive HTML5 `<canvas>` temperature trend chart and a scrollable hourly breakdown strip.
- **7-Day Forecast**: Dynamic daily rows displaying weekday, local date, condition icon & label, maximum precipitation probability, low/high temperatures, and proportional weekly temperature range bars.
- **Celsius / Fahrenheit Toggle & Refresh**: Instant client-side `°C` / `°F` switching and a **Refresh Weather** button that re-fetches weather using stored coordinates without repeating geocoding.
- **Recent Searches & Theme Persistence**: Saves up to 6 recent cities and Light/Dark mode preferences separately in `localStorage`, with graceful fallback if storage is disabled.

---

## Open-Meteo REST APIs & Workflows

SkyCast uses two free, keyless HTTPS APIs from Open-Meteo:

- **Weather Forecast API Docs**: https://open-meteo.com/en/docs  
- **Geocoding API Docs**: https://open-meteo.com/en/docs/geocoding-api

### 1. Geocoding API Workflow (`https://geocoding-api.open-meteo.com/v1/search`)
1. User enters a city name and submits the form (or presses `Enter`).
2. `validateCityInput()` trims whitespace and blocks empty or non-letter queries locally.
3. `searchCities()` builds a safe URL using `URLSearchParams` (`name`, `count=5`, `language=en`, `format=json`).
4. `fetchJson()` sends an asynchronous HTTP `GET` request with an `AbortController` timeout.
5. The parsed JSON `results` array is validated and mapped into `{ id, name, latitude, longitude, country, admin1, timezone }`.
6. If multiple matches exist, SkyCast displays a selection list so the user picks the right location.

### 2. Forecast API Workflow (`https://api.open-meteo.com/v1/forecast`)
1. `fetchWeather(latitude, longitude)` constructs a `URLSearchParams` query requesting:
   - `current`: `temperature_2m`, `relative_humidity_2m`, `apparent_temperature`, `weather_code`, `wind_speed_10m`, `wind_direction_10m`, `surface_pressure`, `precipitation`, `cloud_cover`, `is_day`
   - `hourly`: `temperature_2m`, `relative_humidity_2m`, `weather_code`, `precipitation_probability`, `wind_speed_10m`
   - `daily`: `weather_code`, `temperature_2m_max`, `temperature_2m_min`, `sunrise`, `sunset`, `precipitation_probability_max`
   - `timezone=auto`, `forecast_days=7`, `temperature_unit=celsius`, `wind_speed_unit=kmh`
2. `validateWeatherResponse()` checks that `current`, `hourly`, and `daily` objects and parallel arrays are present.
3. `normalizeWeatherData()` matches parallel hourly and daily arrays by index, preserves valid `0` readings (never turning `0` into `"Unavailable"`), and selects the next 24 upcoming hours in the city's local timezone.

---

## Core Asynchronous JavaScript Concepts Explained

- **Fetch API & Promises**: `fetch(url)` returns a `Promise` representing an eventual HTTP response. Unlike older synchronous requests, the browser stays responsive while waiting for the server.
- **`async` / `await`**: Marking a function `async` lets us write asynchronous code that reads top-to-bottom. `await fetch(...)` pauses inside that function until the response arrives, and `await response.json()` waits for the response body to be parsed into JavaScript objects.
- **Checking `response.ok`**: `fetch()` only rejects on network failures (like losing Wi-Fi). HTTP errors like `400`, `429`, or `500` still resolve normally, so checking `if (!response.ok)` is essential before parsing JSON.
- **JSON Processing**: Open-Meteo returns nested JSON objects (`data.current.temperature_2m`) alongside parallel arrays (`hourly.time[i]` paired with `hourly.temperature_2m[i]`). SkyCast uses `.filter()`, `.map()`, `.slice()`, and `.forEach()` to safely pair and validate values.
- **Request Cancellation (`AbortController`)**: If a user searches quickly twice in a row, `AbortController.abort()` cancels the older HTTP request, and a monotonic `activeRequestToken` prevents stale responses from overwriting newer city data.

---

## Error Handling & State Architecture

- **Centralized State (`assets/js/app.js`)**: A single `state` object holds `selectedCity`, `cityMatches`, `weather`, `status`, `error`, `isStale`, `lastFetchedAt`, `temperatureUnit`, `recentSearches`, `theme`, `activeAbortController`, and `activeRequestToken`.
- **Typed `ApiError` Class (`assets/js/api.js`)**: Translates low-level failures into clear, non-technical messages:
  - Empty / invalid city input -> *"Please enter a city name."*
  - No matching city -> *"No matching city was found. Try another city."*
  - Offline / network error -> *"Unable to connect. Check your internet connection."*
  - HTTP `429` rate limit -> *"Too many requests. Please try again later."*
  - HTTP `5xx` / invalid JSON -> *"Weather data is temporarily unavailable."*
  - Request timeout -> *"The request timed out. Please try again."*
- **Stale Data Protection**: If a refresh fails after weather is already displayed, SkyCast keeps the prior reading visible with an explicit *"Showing previous data (refresh failed)"* badge and a **Retry** button.

---

## Project Folder Structure

```text
task-04-weather-dashboard/
├── index.html
├── favicon.svg
├── README.md
├── .gitignore
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── images/
│   └── js/
│       ├── api.js
│       ├── app.js
│       ├── theme.js
│       └── weather-icons.js
└── tests/
    ├── manual-test-checklist.md
    └── run-tests.mjs
```

---

## Local Setup & Running

Because ES Modules (`<script type="module">`) require HTTP(S) rather than `file://`, serve the root folder with any static HTTP server:

```bash
# Option 1: Python built-in HTTP server
python3 -m http.server 3000

# Option 2: Node static server
npx serve -l 3000 .
```

Then open `http://localhost:3000` in your browser. No API keys, environment variables, or build tools are required.

---

## Testing & Actual Test Results

Run the automated integration and mocked-failure test suite with Node.js (v18+):

```bash
node tests/run-tests.mjs
```

### Verified Automated Test Results (`14 / 14 Passed`)

1. **[Mock/Unit]** Rejects empty, whitespace-only, and numeric-only city inputs (`PASS`)
2. **[Mock/Unit]** Rejects missing or non-numeric coordinates in `fetchWeather()` (`PASS`)
3. **[Mock/Unit]** Handles simulated network failure with retryable `NETWORK_ERROR` (`PASS`)
4. **[Mock/Unit]** Handles simulated request timeout via `AbortController` (`PASS`)
5. **[Mock/Unit]** Distinguishes external `AbortController` cancellation (`ABORTED`) from network failures (`PASS`)
6. **[Mock/Unit]** Maps HTTP `400`, `429` rate-limit, and `503` server responses to user-friendly messages (`PASS`)
7. **[Mock/Unit]** Catches malformed/invalid JSON safely (`PASS`)
8. **[Mock/Unit]** Rejects incomplete weather response structures (`PASS`)
9. **[Mock/Unit]** Preserves valid numeric `0` values (`0°C`, `0%`, `0 km/h`, `0 mm`, WMO `0`, `0°` wind) and keeps `null` as missing (`PASS`)
10. **[Mock/Unit]** Parses city-local ISO timestamps without host browser timezone drift (`PASS`)
11. **[Live API]** Geocodes `"New Delhi"` (with space) and verifies coordinates (`PASS`)
12. **[Live API]** Geocodes `"London"` and returns multiple matching locations (`PASS`)
13. **[Live API]** Throws `CITY_NOT_FOUND` for nonexistent city `"Xyzqwertynonexistentcity"` (`PASS`)
14. **[Live API]** Fetches live Forecast API data for `"Bhopal"` and `"Tokyo"`, verifying 24 strictly upcoming hours and 7 daily entries (`PASS`)

*See `tests/manual-test-checklist.md` for the full 30-point browser UI, responsive layout (`320px`–`1920px`), keyboard navigation, and theme checklist.*

---

## Deployment Instructions (Static Hosting)

SkyCast is 100% static and works directly on:
- **GitHub Pages**: Push this repository to GitHub (`task-04-weather-dashboard`), go to **Settings -> Pages**, choose `main` branch and `/ (root)` folder, and save.
- **Netlify / Vercel**: Connect the repository with no build command required (publish directory `.`).

---

## GitHub Submission Guide

```bash
git init
git add .
git commit -m "feat: build asynchronous weather dashboard with REST API integration"
git branch -M main
git remote add origin https://github.com/<your-username>/task-04-weather-dashboard.git
git push -u origin main
```

---

## Data Source Attribution & Limitations

- Weather and geocoding data provided by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Limitations**:
  - Requires active internet connectivity; offline mode shows an error banner with Retry.
  - Weather metrics come from numerical weather prediction models and may differ slightly from physical local weather stations.
  - Free Open-Meteo public endpoints are subject to non-commercial fair-use rate limits.
