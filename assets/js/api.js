/**
 * SkyCast Open-Meteo REST API Client & JSON Data Processor
 * --------------------------------------------------------
 * Demonstrates modern asynchronous JavaScript using:
 * - Native Fetch API (HTTP GET requests)
 * - async / await and JavaScript Promises
 * - AbortController for request cancellation & request timeouts
 * - URLSearchParams for safe HTTPS URL construction
 * - Defensive JSON parsing and nested array/object extraction
 *
 * Official Open-Meteo Docs:
 * - Weather Forecast API: https://open-meteo.com/en/docs
 * - Geocoding API:        https://open-meteo.com/en/docs/geocoding-api
 */

export const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
export const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
export const DEFAULT_TIMEOUT_MS = 10000;

/**
 * Custom error class that separates user-friendly display messages from
 * technical diagnostic codes so raw errors are never exposed in the UI.
 */
export class ApiError extends Error {
  /**
   * @param {string} userMessage - Clear, accessible message safe for display
   * @param {string} code - Internal error category (e.g. 'TIMEOUT', 'HTTP_429')
   * @param {boolean} retryable - Whether offering a Retry button makes sense
   * @param {unknown} [cause] - Optional technical cause for console diagnostics
   */
  constructor(userMessage, code, retryable = false, cause = null) {
    super(userMessage);
    this.name = 'ApiError';
    this.userMessage = userMessage;
    this.code = code;
    this.retryable = retryable;
    if (cause !== null) {
      this.cause = cause;
    }
  }
}

/**
 * Checks whether a value is a valid finite number.
 * Crucial: numeric 0 (e.g. 0°C, 0% rain, 0 km/h wind) MUST return true so
 * valid zero weather readings are never replaced with "Unavailable".
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Validates and normalizes a city search query before calling the API.
 *
 * @param {string} rawInput
 * @returns {{ valid: boolean, query: string, errorMessage?: string }}
 */
export function validateCityInput(rawInput) {
  const query = typeof rawInput === 'string' ? rawInput.trim() : '';

  if (!query) {
    return {
      valid: false,
      query: '',
      errorMessage: 'Please enter a city name.'
    };
  }

  if (query.length < 2) {
    return {
      valid: false,
      query,
      errorMessage: 'Please enter at least 2 characters for a city name.'
    };
  }

  // Require at least one Unicode letter so inputs like "12345" or "???" fail cleanly.
  const hasLetter = /\p{L}/u.test(query);
  // Allow letters, spaces, hyphens, apostrophes, periods, and commas (e.g. "St. John's, CA").
  const hasDisallowedChars = /[^\p{L}\p{M}\s.,'-]/u.test(query);

  if (!hasLetter || hasDisallowedChars) {
    return {
      valid: false,
      query,
      errorMessage: 'Please enter a valid city name using letters.'
    };
  }

  return { valid: true, query };
}

/**
 * Generic asynchronous helper that performs an HTTP GET request via fetch(),
 * enforces a request timeout using AbortController, checks response.ok,
 * and safely parses the JSON response body.
 *
 * @param {string} url - Full HTTPS request URL
 * @param {{ signal?: AbortSignal, timeoutMs?: number, fetchFn?: typeof fetch }} [options]
 * @returns {Promise<unknown>} Parsed JSON payload
 */
export async function fetchJson(url, options = {}) {
  const {
    signal: externalSignal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchFn = globalThis.fetch
  } = options;

  // Fail fast if the browser explicitly reports offline status.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(
      'Unable to connect. Check your internet connection.',
      'OFFLINE',
      true
    );
  }

  // Create an internal AbortController to manage timeouts and combine it
  // with any external cancellation signal (such as a newer city search).
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new ApiError('Request cancelled.', 'ABORTED', false);
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    // Wait asynchronously for the HTTP response Promise to settle.
    const response = await fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    // Fetch only rejects on network failure; HTTP 4xx/5xx must check response.ok.
    if (!response.ok) {
      if (response.status === 400) {
        throw new ApiError(
          'The search request could not be processed. Try a different city name.',
          'HTTP_400',
          false
        );
      }
      if (response.status === 429) {
        throw new ApiError(
          'Too many requests. Please try again later.',
          'HTTP_429',
          true
        );
      }
      if (response.status >= 500) {
        throw new ApiError(
          'Weather data is temporarily unavailable.',
          `HTTP_${response.status}`,
          true
        );
      }
      throw new ApiError(
        'Weather data is temporarily unavailable.',
        `HTTP_${response.status}`,
        true
      );
    }

    // Parse JSON asynchronously; catch malformed or empty response bodies.
    try {
      const data = await response.json();
      return data;
    } catch (jsonError) {
      throw new ApiError(
        'Weather data is temporarily unavailable.',
        'INVALID_JSON',
        true,
        jsonError
      );
    }
  } catch (error) {
    // Preserve typed ApiError instances thrown above.
    if (error instanceof ApiError) {
      throw error;
    }

    // Distinguish deliberate cancellation (newer search) from a timeout.
    if (error && error.name === 'AbortError') {
      if (timedOut) {
        throw new ApiError(
          'The request timed out. Please try again.',
          'TIMEOUT',
          true,
          error
        );
      }
      throw new ApiError('Request cancelled.', 'ABORTED', false, error);
    }

    // Network-level errors (DNS failure, CORS block, connection reset, offline).
    throw new ApiError(
      'Unable to connect. Check your internet connection.',
      'NETWORK_ERROR',
      true,
      error
    );
  } finally {
    // Always clean up timers and event listeners regardless of success or error.
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Queries Open-Meteo's Geocoding REST API to convert a city name into
 * structured location objects containing coordinates and regional metadata.
 *
 * @param {string} cityName
 * @param {{ signal?: AbortSignal, timeoutMs?: number, fetchFn?: typeof fetch }} [options]
 * @returns {Promise<Array<{
 *   id: number | string,
 *   name: string,
 *   latitude: number,
 *   longitude: number,
 *   country: string,
 *   admin1: string,
 *   timezone: string
 * }>>}
 */
export async function searchCities(cityName, options = {}) {
  const validation = validateCityInput(cityName);
  if (!validation.valid) {
    throw new ApiError(validation.errorMessage, 'VALIDATION_ERROR', false);
  }

  // Safely encode all query parameters using native URLSearchParams.
  const params = new URLSearchParams({
    name: validation.query,
    count: '5',
    language: 'en',
    format: 'json'
  });

  const requestUrl = `${GEOCODING_ENDPOINT}?${params.toString()}`;
  const payload = await fetchJson(requestUrl, options);

  if (!payload || typeof payload !== 'object') {
    throw new ApiError(
      'Weather data is temporarily unavailable.',
      'INVALID_GEOCODING_STRUCTURE',
      true
    );
  }

  // Open-Meteo omits `results` when no locations match the query.
  const rawResults = Array.isArray(payload.results) ? payload.results : [];

  // Filter and normalize nested location objects, ensuring coordinates are valid numbers.
  const normalizedCities = rawResults
    .filter((item) => (
      item &&
      typeof item === 'object' &&
      typeof item.name === 'string' &&
      isValidNumber(item.latitude) &&
      isValidNumber(item.longitude)
    ))
    .map((item) => ({
      id: item.id ?? `${item.latitude.toFixed(4)},${item.longitude.toFixed(4)}`,
      name: item.name.trim(),
      latitude: item.latitude,
      longitude: item.longitude,
      country: typeof item.country === 'string' ? item.country.trim() : '',
      admin1: typeof item.admin1 === 'string' ? item.admin1.trim() : '',
      timezone: typeof item.timezone === 'string' ? item.timezone.trim() : ''
    }));

  if (normalizedCities.length === 0) {
    throw new ApiError(
      'No matching city was found. Try another city.',
      'CITY_NOT_FOUND',
      false
    );
  }

  return normalizedCities;
}

/**
 * Validates the nested JSON structure returned by Open-Meteo's Forecast API
 * before extracting fields for rendering.
 *
 * @param {unknown} data
 * @returns {Record<string, any>}
 */
export function validateWeatherResponse(data) {
  if (!data || typeof data !== 'object') {
    throw new ApiError(
      'Weather data is temporarily unavailable.',
      'INVALID_WEATHER_STRUCTURE',
      true
    );
  }

  const record = /** @type {Record<string, any>} */ (data);
  const { current, hourly, daily } = record;

  if (!current || typeof current !== 'object' || typeof current.time !== 'string') {
    throw new ApiError(
      'Weather data is temporarily unavailable.',
      'MISSING_CURRENT_SECTION',
      true
    );
  }

  if (
    !hourly ||
    typeof hourly !== 'object' ||
    !Array.isArray(hourly.time) ||
    !Array.isArray(hourly.temperature_2m) ||
    hourly.time.length === 0
  ) {
    throw new ApiError(
      'Weather data is temporarily unavailable.',
      'MISSING_HOURLY_SECTION',
      true
    );
  }

  if (
    !daily ||
    typeof daily !== 'object' ||
    !Array.isArray(daily.time) ||
    !Array.isArray(daily.temperature_2m_max) ||
    !Array.isArray(daily.temperature_2m_min) ||
    daily.time.length === 0
  ) {
    throw new ApiError(
      'Weather data is temporarily unavailable.',
      'MISSING_DAILY_SECTION',
      true
    );
  }

  return record;
}

/**
 * Parses a city-local Open-Meteo ISO timestamp ("YYYY-MM-DDTHH:MM" or "YYYY-MM-DD")
 * into UTC epoch milliseconds WITHOUT applying the browser's local timezone offset.
 * This ensures hourly comparisons stay anchored to the selected city's clock.
 *
 * @param {string} isoString
 * @returns {number | null}
 */
export function parseCityLocalIsoToUtcMs(isoString) {
  if (typeof isoString !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(isoString.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] !== undefined ? Number(match[4]) : 0;
  const minute = match[5] !== undefined ? Number(match[5]) : 0;

  return Date.UTC(year, month - 1, day, hour, minute);
}

/**
 * Formats an Open-Meteo city-local timestamp ("YYYY-MM-DDTHH:MM") using UTC
 * calendar arithmetic so the browser's timezone never shifts the city's local time.
 *
 * @param {string} isoString
 * @param {Intl.DateTimeFormatOptions} formatOptions
 * @returns {string}
 */
export function formatCityLocalString(isoString, formatOptions) {
  const utcMs = parseCityLocalIsoToUtcMs(isoString);
  if (utcMs === null) return 'Unavailable';

  return new Intl.DateTimeFormat('en-US', {
    ...formatOptions,
    timeZone: 'UTC'
  }).format(new Date(utcMs));
}

/**
 * Transforms raw Open-Meteo Forecast JSON (parallel arrays and nested objects)
 * into a clean, normalized application structure.
 *
 * @param {Record<string, any>} raw
 */
export function normalizeWeatherData(raw) {
  const current = raw.current;
  const currentUnits = raw.current_units || {};
  const hourly = raw.hourly;
  const daily = raw.daily;

  const normalizedCurrent = {
    time: typeof current.time === 'string' ? current.time : null,
    temperature: isValidNumber(current.temperature_2m) ? current.temperature_2m : null,
    apparentTemperature: isValidNumber(current.apparent_temperature) ? current.apparent_temperature : null,
    humidity: isValidNumber(current.relative_humidity_2m) ? current.relative_humidity_2m : null,
    weatherCode: isValidNumber(current.weather_code) ? current.weather_code : null,
    windSpeed: isValidNumber(current.wind_speed_10m) ? current.wind_speed_10m : null,
    windDirection: isValidNumber(current.wind_direction_10m) ? current.wind_direction_10m : null,
    pressure: isValidNumber(current.surface_pressure) ? current.surface_pressure : null,
    precipitation: isValidNumber(current.precipitation) ? current.precipitation : null,
    cloudCover: isValidNumber(current.cloud_cover) ? current.cloud_cover : null,
    isDay: current.is_day === 1,
    units: {
      temperature: currentUnits.temperature_2m || '°C',
      windSpeed: currentUnits.wind_speed_10m || 'km/h',
      pressure: currentUnits.surface_pressure || 'hPa',
      precipitation: currentUnits.precipitation || 'mm',
      humidity: currentUnits.relative_humidity_2m || '%',
      cloudCover: currentUnits.cloud_cover || '%'
    }
  };

  // Match parallel hourly arrays by index.
  const currentTimestampMs = parseCityLocalIsoToUtcMs(current.time);
  const hourlyCount = hourly.time.length;
  const allHours = [];

  for (let i = 0; i < hourlyCount; i += 1) {
    const timeStr = hourly.time[i];
    const slotMs = parseCityLocalIsoToUtcMs(timeStr);
    if (slotMs === null) continue;

    allHours.push({
      time: timeStr,
      slotMs,
      temperature: isValidNumber(hourly.temperature_2m?.[i]) ? hourly.temperature_2m[i] : null,
      humidity: isValidNumber(hourly.relative_humidity_2m?.[i]) ? hourly.relative_humidity_2m[i] : null,
      weatherCode: isValidNumber(hourly.weather_code?.[i]) ? hourly.weather_code[i] : null,
      precipitationProbability: isValidNumber(hourly.precipitation_probability?.[i])
        ? hourly.precipitation_probability[i]
        : null,
      windSpeed: isValidNumber(hourly.wind_speed_10m?.[i]) ? hourly.wind_speed_10m[i] : null
    });
  }

  // Filter strictly upcoming hours relative to the API's current weather timestamp
  // so already-elapsed hours of the day are never shown as upcoming.
  const upcomingHours = (currentTimestampMs !== null
    ? allHours.filter((slot) => slot.slotMs > currentTimestampMs)
    : allHours
  ).slice(0, 24);

  // Match parallel daily arrays by index (up to 7 days).
  const dailySunrise = Array.isArray(daily.sunrise) ? daily.sunrise : [];
  const dailySunset = Array.isArray(daily.sunset) ? daily.sunset : [];

  const dailyForecast = daily.time
    .slice(0, 7)
    .map((dateStr, index) => ({
      date: typeof dateStr === 'string' ? dateStr : null,
      weatherCode: isValidNumber(daily.weather_code?.[index]) ? daily.weather_code[index] : null,
      tempMax: isValidNumber(daily.temperature_2m_max?.[index]) ? daily.temperature_2m_max[index] : null,
      tempMin: isValidNumber(daily.temperature_2m_min?.[index]) ? daily.temperature_2m_min[index] : null,
      sunrise: typeof dailySunrise[index] === 'string' ? dailySunrise[index] : null,
      sunset: typeof dailySunset[index] === 'string' ? dailySunset[index] : null,
      precipitationProbabilityMax: isValidNumber(daily.precipitation_probability_max?.[index])
        ? daily.precipitation_probability_max[index]
        : null
    }))
    .filter((day) => day.date !== null);

  return {
    timezone: typeof raw.timezone === 'string' ? raw.timezone : '',
    timezoneAbbreviation: typeof raw.timezone_abbreviation === 'string' ? raw.timezone_abbreviation : '',
    utcOffsetSeconds: isValidNumber(raw.utc_offset_seconds) ? raw.utc_offset_seconds : 0,
    current: normalizedCurrent,
    hourly: upcomingHours,
    daily: dailyForecast
  };
}

/**
 * Fetches current weather, 24-hour upcoming forecast, and 7-day forecast
 * from Open-Meteo's Forecast REST API using valid coordinates.
 *
 * @param {number} latitude
 * @param {number} longitude
 * @param {{ signal?: AbortSignal, timeoutMs?: number, fetchFn?: typeof fetch }} [options]
 */
export async function fetchWeather(latitude, longitude, options = {}) {
  if (!isValidNumber(latitude) || !isValidNumber(longitude)) {
    throw new ApiError(
      'Location coordinates are missing or invalid.',
      'MISSING_COORDINATES',
      false
    );
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'weather_code',
      'wind_speed_10m',
      'wind_direction_10m',
      'surface_pressure',
      'precipitation',
      'cloud_cover',
      'is_day'
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'weather_code',
      'precipitation_probability',
      'wind_speed_10m'
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'precipitation_probability_max'
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh'
  });

  const requestUrl = `${FORECAST_ENDPOINT}?${params.toString()}`;
  const rawData = await fetchJson(requestUrl, options);
  const validatedData = validateWeatherResponse(rawData);
  return normalizeWeatherData(validatedData);
}
