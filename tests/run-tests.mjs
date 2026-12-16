/**
 * Automated Integration & Deterministic Unit Test Suite for SkyCast
 * ------------------------------------------------------------------
 * Uses Node's built-in assert module (zero external test dependencies).
 * Clearly separates:
 *  1. Live Open-Meteo REST API integration tests
 *  2. Deterministic mocked failure & edge-case tests
 */

import assert from 'node:assert/strict';
import {
  ApiError,
  fetchJson,
  fetchWeather,
  formatCityLocalString,
  normalizeWeatherData,
  parseCityLocalIsoToUtcMs,
  searchCities,
  validateCityInput,
  validateWeatherResponse
} from '../assets/js/api.js';
import {
  formatWindDirection,
  getWeatherDescription
} from '../assets/js/weather-icons.js';

const results = [];

async function runTest(name, fn) {
  const start = Date.now();
  try {
    await fn();
    const ms = Date.now() - start;
    results.push({ name, status: 'PASS', ms });
    console.log(`PASS (${ms}ms): ${name}`);
  } catch (error) {
    const ms = Date.now() - start;
    results.push({ name, status: 'FAIL', ms, error: error.message });
    console.error(`FAIL (${ms}ms): ${name}\n  -> ${error.message}`);
  }
}

/* ==========================================================================
   1. Input Validation & Deterministic Mocked Failure Tests
   ========================================================================== */

await runTest('[Mock/Unit] Rejects empty and whitespace-only city input', async () => {
  assert.equal(validateCityInput('').valid, false);
  assert.equal(validateCityInput('   \t\n ').valid, false);
  assert.equal(validateCityInput('12345').valid, false);
  assert.equal(validateCityInput('New Delhi').valid, true);
  assert.equal(validateCityInput('  Bhopal  ').query, 'Bhopal');
});

await runTest('[Mock/Unit] Rejects missing or invalid coordinates in fetchWeather', async () => {
  await assert.rejects(
    () => fetchWeather(null, 77.22),
    (err) => err instanceof ApiError && err.code === 'MISSING_COORDINATES'
  );
  await assert.rejects(
    () => fetchWeather(28.6, undefined),
    (err) => err instanceof ApiError && err.code === 'MISSING_COORDINATES'
  );
});

await runTest('[Mock/Unit] Handles simulated network failure gracefully', async () => {
  const failingFetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(
    () => fetchJson('https://example.invalid/test', { fetchFn: failingFetch }),
    (err) => err instanceof ApiError && err.code === 'NETWORK_ERROR' && err.retryable === true
  );
});

await runTest('[Mock/Unit] Handles simulated request timeout via AbortController', async () => {
  const slowFetch = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        const abortErr = new Error('The operation was aborted.');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    });

  await assert.rejects(
    () => fetchJson('https://example.invalid/slow', { fetchFn: slowFetch, timeoutMs: 25 }),
    (err) => err instanceof ApiError && err.code === 'TIMEOUT' && err.retryable === true
  );
});

await runTest('[Mock/Unit] Distinguishes external AbortController cancellation from network errors', async () => {
  const controller = new AbortController();
  const slowFetch = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        const abortErr = new Error('Aborted');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    });

  const promise = fetchJson('https://example.invalid/abort', {
    fetchFn: slowFetch,
    signal: controller.signal,
    timeoutMs: 5000
  });
  controller.abort();

  await assert.rejects(
    () => promise,
    (err) => err instanceof ApiError && err.code === 'ABORTED'
  );
});

await runTest('[Mock/Unit] Handles HTTP 400, 429 rate-limit, and 503 server errors', async () => {
  const mockStatus = (status) => async () => ({
    ok: false,
    status,
    json: async () => ({})
  });

  await assert.rejects(
    () => fetchJson('https://example.invalid/400', { fetchFn: mockStatus(400) }),
    (err) => err instanceof ApiError && err.code === 'HTTP_400'
  );
  await assert.rejects(
    () => fetchJson('https://example.invalid/429', { fetchFn: mockStatus(429) }),
    (err) => err instanceof ApiError && err.code === 'HTTP_429' && /Too many requests/i.test(err.userMessage)
  );
  await assert.rejects(
    () => fetchJson('https://example.invalid/503', { fetchFn: mockStatus(503) }),
    (err) => err instanceof ApiError && err.code === 'HTTP_503'
  );
});

await runTest('[Mock/Unit] Handles invalid JSON response body safely', async () => {
  const badJsonFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('Unexpected token < in JSON');
    }
  });

  await assert.rejects(
    () => fetchJson('https://example.invalid/badjson', { fetchFn: badJsonFetch }),
    (err) => err instanceof ApiError && err.code === 'INVALID_JSON'
  );
});

await runTest('[Mock/Unit] Validates weather response structure and rejects missing sections', async () => {
  assert.throws(
    () => validateWeatherResponse({ current: {} }),
    (err) => err instanceof ApiError && err.code === 'MISSING_CURRENT_SECTION'
  );
  assert.throws(
    () => validateWeatherResponse({ current: { time: '2026-12-16T12:00' }, hourly: {} }),
    (err) => err instanceof ApiError && err.code === 'MISSING_HOURLY_SECTION'
  );
});

await runTest('[Mock/Unit] Preserves valid numeric 0 values and keeps null as missing', async () => {
  const mockPayload = {
    timezone: 'UTC',
    timezone_abbreviation: 'UTC',
    utc_offset_seconds: 0,
    current_units: {
      temperature_2m: '°C',
      relative_humidity_2m: '%',
      wind_speed_10m: 'km/h',
      surface_pressure: 'hPa',
      precipitation: 'mm',
      cloud_cover: '%'
    },
    current: {
      time: '2026-12-16T10:15',
      temperature_2m: 0,
      relative_humidity_2m: 0,
      apparent_temperature: 0,
      weather_code: 0,
      wind_speed_10m: 0,
      wind_direction_10m: 0,
      surface_pressure: null,
      precipitation: 0,
      cloud_cover: 0,
      is_day: 1
    },
    hourly: {
      time: ['2026-12-16T09:00', '2026-12-16T10:00', '2026-12-16T11:00', '2026-12-16T12:00'],
      temperature_2m: [1, 2, 0, -2],
      relative_humidity_2m: [50, 60, 0, 40],
      weather_code: [0, 1, 0, 3],
      precipitation_probability: [10, 20, 0, null],
      wind_speed_10m: [5, 6, 0, 4]
    },
    daily: {
      time: ['2026-12-16'],
      weather_code: [0],
      temperature_2m_max: [0],
      temperature_2m_min: [-4],
      sunrise: ['2026-12-16T06:45'],
      sunset: ['2026-12-16T17:15'],
      precipitation_probability_max: [0]
    }
  };

  const normalized = normalizeWeatherData(mockPayload);
  assert.equal(normalized.current.temperature, 0);
  assert.equal(normalized.current.humidity, 0);
  assert.equal(normalized.current.windSpeed, 0);
  assert.equal(normalized.current.windDirection, 0);
  assert.equal(normalized.current.precipitation, 0);
  assert.equal(normalized.current.cloudCover, 0);
  assert.equal(normalized.current.weatherCode, 0);
  assert.equal(normalized.current.pressure, null);

  // Must select only strictly upcoming hours after 10:15 -> 11:00 and 12:00
  assert.equal(normalized.hourly.length, 2);
  assert.equal(normalized.hourly[0].time, '2026-12-16T11:00');
  assert.equal(normalized.hourly[0].temperature, 0);
  assert.equal(normalized.hourly[0].precipitationProbability, 0);
  assert.equal(normalized.hourly[1].precipitationProbability, null);

  assert.equal(formatWindDirection(0), 'N (0°)');
  assert.equal(formatWindDirection(null), null);
  assert.equal(getWeatherDescription(0, true).label, 'Clear sky');
  assert.equal(getWeatherDescription(0, false).iconKey, 'clear-night');
  assert.equal(getWeatherDescription(999, true).iconKey, 'unknown');
});

await runTest('[Mock/Unit] Parses city-local timestamps without host timezone drift', async () => {
  const utcMs = parseCityLocalIsoToUtcMs('2026-12-16T14:30');
  assert.equal(utcMs, Date.UTC(2026, 11, 16, 14, 30));
  const formatted = formatCityLocalString('2026-12-16T14:30', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  assert.equal(formatted, '14:30');
});

/* ==========================================================================
   2. Live Open-Meteo REST API Integration Tests
   ========================================================================== */

await runTest('[Live API] Geocodes "New Delhi" with spaces and returns valid coordinates', async () => {
  const cities = await searchCities('New Delhi');
  assert.ok(cities.length >= 1);
  const first = cities[0];
  assert.equal(first.name, 'New Delhi');
  assert.ok(Math.abs(first.latitude - 28.63) < 0.5);
  assert.ok(Math.abs(first.longitude - 77.22) < 0.5);
});

await runTest('[Live API] Geocodes "London" and returns multiple matching locations', async () => {
  const cities = await searchCities('London');
  assert.ok(cities.length > 1, 'Expected multiple cities named London');
  assert.ok(cities.some((c) => c.country === 'United Kingdom'));
});

await runTest('[Live API] Returns CITY_NOT_FOUND for nonexistent city name', async () => {
  await assert.rejects(
    () => searchCities('Xyzqwertynonexistentcity'),
    (err) => err instanceof ApiError && err.code === 'CITY_NOT_FOUND'
  );
});

await runTest('[Live API] Fetches live Forecast API data for Bhopal and Tokyo', async () => {
  const bhopalList = await searchCities('Bhopal');
  const bhopal = bhopalList[0];
  const bhopalWeather = await fetchWeather(bhopal.latitude, bhopal.longitude);

  assert.ok(typeof bhopalWeather.current.temperature === 'number');
  assert.ok(typeof bhopalWeather.current.humidity === 'number');
  assert.ok(typeof bhopalWeather.current.windSpeed === 'number');
  assert.equal(bhopalWeather.hourly.length, 24);
  assert.equal(bhopalWeather.daily.length, 7);

  // Verify every hourly entry is strictly after current.time
  const currentMs = parseCityLocalIsoToUtcMs(bhopalWeather.current.time);
  assert.ok(bhopalWeather.hourly.every((h) => h.slotMs > currentMs));

  const tokyoList = await searchCities('Tokyo');
  const tokyo = tokyoList[0];
  const tokyoWeather = await fetchWeather(tokyo.latitude, tokyo.longitude);
  assert.equal(tokyoWeather.timezone, 'Asia/Tokyo');
  assert.equal(tokyoWeather.daily.length, 7);
});

const failed = results.filter((r) => r.status === 'FAIL');
console.log(`\nTest Summary: ${results.length - failed.length}/${results.length} passed.`);
if (failed.length > 0) {
  process.exitCode = 1;
}
