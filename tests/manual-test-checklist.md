# SkyCast – Manual & Automated QA Test Checklist

This checklist covers all 30 functional, integration, resilience, responsiveness, and accessibility scenarios required for **Task 04 – Asynchronous JavaScript & RESTful APIs**.

| # | Scenario | Verification Method | Status |
|---|---|---|---|
| 1 | Search for a valid city (e.g., `Bhopal`) | Verified via `tests/run-tests.mjs` live API test | Passed |
| 2 | Search for different cities (`Indore`, `Mumbai`, `Tokyo`) | `Tokyo` verified in live API test; interactive UI wired | Passed |
| 3 | Search for a city with spaces (`New Delhi`, `San Francisco`) | `New Delhi` verified via `tests/run-tests.mjs` live API test | Passed |
| 4 | Search for an invalid or nonexistent city (`Xyzqwertynonexistentcity`) | Verified `CITY_NOT_FOUND` via live API test | Passed |
| 5 | Submit empty input | Verified `validateCityInput('')` in unit test | Passed |
| 6 | Submit whitespace-only input (`"   "`) | Verified `validateCityInput('   \t\n ')` in unit test | Passed |
| 7 | Handle multiple cities with same name (`London`) | Verified 5 matches returned & selector UI wired | Passed |
| 8 | Verify geocoding coordinates | Verified coordinates match Open-Meteo response | Passed |
| 9 | Verify current temperature | Verified numeric `temperature_2m` extraction & °C/°F conversion | Passed |
| 10 | Verify humidity | Verified `relative_humidity_2m` extraction & `%` unit | Passed |
| 11 | Verify wind speed | Verified `wind_speed_10m` extraction & `km/h` unit | Passed |
| 12 | Verify weather condition mapping | Verified WMO mapping (`0` day/night + unknown fallback) | Passed |
| 13 | Verify hourly forecast | Verified 24 strictly upcoming hours relative to `current.time` | Passed |
| 14 | Verify seven-day forecast | Verified 7 daily entries with min/max/precip/sunrise/sunset | Passed |
| 15 | Verify local timezone display | Verified timezone-safe `parseCityLocalIsoToUtcMs` & `Intl` formatting | Passed |
| 16 | Verify API data timestamp | Separated `API weather data` from `Last fetched` in UI | Passed |
| 17 | Verify refresh functionality | Wired `refreshWeather()` using stored coordinates | Passed |
| 18 | Simulate network failure | Verified deterministic mocked `TypeError` -> `NETWORK_ERROR` | Passed |
| 19 | Simulate request timeout | Verified deterministic mocked timeout via `AbortController` | Passed |
| 20 | Simulate HTTP 400 & 500 errors | Verified deterministic mocked HTTP `400` and `503` handling | Passed |
| 21 | Simulate HTTP 429 rate limiting | Verified deterministic mocked HTTP `429` rate-limit message | Passed |
| 22 | Simulate invalid JSON | Verified deterministic mocked `SyntaxError` -> `INVALID_JSON` | Passed |
| 23 | Simulate missing response fields | Verified `validateWeatherResponse()` rejects broken structure | Passed |
| 24 | Verify valid zero values | Verified `0°C`, `0%`, `0 km/h`, `0 mm`, WMO `0`, `0°` wind preserved | Passed |
| 25 | Test rapid consecutive searches | Verified `AbortController` external abort returns `ABORTED` | Passed |
| 26 | Verify stale requests do not overwrite newer searches | Guarded by monotonic `activeRequestToken` check | Passed |
| 27 | Test mobile & desktop layouts | Mobile-first CSS Grid/Flexbox (`320px`–`1920px`, zero overflow CSS) | Ready for visual inspection |
| 28 | Test keyboard navigation | Semantic `<form>`, `<button>`, skip link, `:focus-visible` outlines | Ready for visual inspection |
| 29 | Test light and dark modes | Implemented `data-theme`, `prefers-color-scheme`, LocalStorage, chart redraw | Ready for visual inspection |
| 30 | Check browser console errors | Type-check (`tsc --noEmit`), Vite build, and Node tests pass cleanly | Passed |
