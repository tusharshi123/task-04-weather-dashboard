/**
 * SkyCast – Weather Dashboard Application Controller
 * ------------------------------------------------
 * Coordinates centralized application state, asynchronous API requests,
 * request cancellation (AbortController), LocalStorage persistence,
 * and safe dynamic DOM rendering.
 */

import {
  ApiError,
  fetchWeather,
  formatCityLocalString,
  isValidNumber,
  searchCities,
  validateCityInput
} from './api.js';
import { initializeTheme } from './theme.js';
import {
  createWeatherIconElement,
  formatWindDirection,
  getWeatherDescription
} from './weather-icons.js';

const RECENT_SEARCHES_KEY = 'skycast_recent_searches';
const TEMP_UNIT_KEY = 'skycast_temp_unit';
const MAX_RECENT_SEARCHES = 6;
const DEFAULT_CITY = 'New Delhi';

/**
 * Centralized application state object.
 * Keeps data, request lifecycle, and user preferences in one predictable place.
 */
const state = {
  selectedCity: null,
  cityMatches: [],
  weather: null,
  status: 'idle', // 'idle' | 'loading' | 'success' | 'error'
  error: null,
  isStale: false,
  lastFetchedAt: null,
  temperatureUnit: 'C',
  recentSearches: [],
  theme: 'light',
  activeAbortController: null,
  activeRequestToken: 0,
  lastRetryAction: null
};

/**
 * Cached DOM element references initialized once at startup.
 */
const dom = {};

function cacheDomElements() {
  dom.themeToggle = document.getElementById('theme-toggle');
  dom.searchForm = document.getElementById('city-search-form');
  dom.searchInput = document.getElementById('city-search-input');
  dom.searchBtn = document.getElementById('search-btn');
  dom.validationMessage = document.getElementById('search-validation-message');
  dom.sampleCities = document.getElementById('sample-cities');

  dom.recentContainer = document.getElementById('recent-searches-container');
  dom.recentList = document.getElementById('recent-searches-list');
  dom.clearHistoryBtn = document.getElementById('clear-history-btn');

  dom.cityResultsPanel = document.getElementById('city-results-panel');
  dom.cityResultsHeading = document.getElementById('city-results-heading');
  dom.cityResultsList = document.getElementById('city-results-list');
  dom.dismissResultsBtn = document.getElementById('dismiss-results-btn');

  dom.statusBanner = document.getElementById('status-banner');
  dom.statusSpinner = document.getElementById('status-spinner');
  dom.statusErrorIcon = document.getElementById('status-error-icon');
  dom.statusMessage = document.getElementById('status-message');
  dom.retryBtn = document.getElementById('retry-btn');

  dom.emptyState = document.getElementById('empty-state');
  dom.dashboardContent = document.getElementById('dashboard-content');

  dom.staleIndicator = document.getElementById('stale-indicator');
  dom.apiTimestamp = document.getElementById('api-timestamp');
  dom.fetchedTimestamp = document.getElementById('fetched-timestamp');
  dom.unitCBtn = document.getElementById('unit-c-btn');
  dom.unitFBtn = document.getElementById('unit-f-btn');
  dom.refreshBtn = document.getElementById('refresh-btn');

  dom.currentCityName = document.getElementById('current-city-name');
  dom.currentRegionCountry = document.getElementById('current-region-country');
  dom.currentLocalTime = document.getElementById('current-local-time');
  dom.currentIconSlot = document.getElementById('current-icon-slot');
  dom.currentTemperature = document.getElementById('current-temperature');
  dom.currentConditionText = document.getElementById('current-condition-text');
  dom.currentFeelsLike = document.getElementById('current-feels-like');
  dom.currentHigh = document.getElementById('current-high');
  dom.currentLow = document.getElementById('current-low');
  dom.currentCoords = document.getElementById('current-coords');

  dom.metricsGrid = document.getElementById('metrics-grid');
  dom.hourlyCanvas = document.getElementById('hourly-temp-chart');
  dom.hourlyList = document.getElementById('hourly-list');
  dom.dailyGrid = document.getElementById('daily-grid');
}

/* ==========================================================================
   Temperature & Time Formatting Helpers
   ========================================================================== */

function convertTemperature(celsius, unit = state.temperatureUnit) {
  if (!isValidNumber(celsius)) return null;
  return unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
}

function formatTemperature(celsius, decimals = 0) {
  const converted = convertTemperature(celsius);
  if (!isValidNumber(converted)) return 'Unavailable';
  const rounded = decimals === 0 ? Math.round(converted) : Number(converted.toFixed(decimals));
  // Normalize -0 to 0 for clean UI presentation.
  const safeVal = Object.is(rounded, -0) ? 0 : rounded;
  return `${safeVal}°${state.temperatureUnit}`;
}

function formatCityLocationLine(city) {
  const parts = [];
  if (city.admin1 && city.admin1.toLowerCase() !== city.name.toLowerCase()) {
    parts.push(city.admin1);
  }
  if (city.country) {
    parts.push(city.country);
  }
  return parts.length > 0 ? parts.join(' · ') : 'International location';
}

/**
 * Computes the current wall-clock date and time in the selected city's timezone.
 * Never defaults to displaying the user's computer timezone as the city's time.
 */
function formatSelectedCityCurrentClock(timezone, utcOffsetSeconds) {
  const now = new Date();

  if (timezone) {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short'
      }).format(now);
    } catch (error) {
      console.warn('Unable to format timezone with Intl.DateTimeFormat:', timezone, error);
    }
  }

  // Fallback using numeric UTC offset returned by Open-Meteo.
  const shifted = new Date(now.getTime() + (utcOffsetSeconds || 0) * 1000);
  return (
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(shifted) + ' (Local)'
  );
}

/* ==========================================================================
   LocalStorage Persistence (Recent Searches & Unit Preference)
   ========================================================================== */

function loadRecentSearches() {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item) => (
        item &&
        typeof item === 'object' &&
        typeof item.name === 'string' &&
        isValidNumber(item.latitude) &&
        isValidNumber(item.longitude)
      ))
      .slice(0, MAX_RECENT_SEARCHES);
  } catch (error) {
    console.warn('Unable to read recent searches from LocalStorage:', error);
    return [];
  }
}

function persistRecentSearches(list) {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
  } catch (error) {
    console.warn('Unable to save recent searches to LocalStorage:', error);
  }
}

export function saveRecentSearch(location) {
  if (!location || !isValidNumber(location.latitude) || !isValidNumber(location.longitude)) {
    return;
  }

  const deduped = state.recentSearches.filter((item) => {
    const sameId = item.id !== undefined && location.id !== undefined && item.id === location.id;
    const sameCoords =
      Math.abs(item.latitude - location.latitude) < 0.01 &&
      Math.abs(item.longitude - location.longitude) < 0.01;
    return !sameId && !sameCoords;
  });

  const entry = {
    id: location.id,
    name: location.name,
    latitude: location.latitude,
    longitude: location.longitude,
    country: location.country || '',
    admin1: location.admin1 || '',
    timezone: location.timezone || ''
  };

  state.recentSearches = [entry, ...deduped].slice(0, MAX_RECENT_SEARCHES);
  persistRecentSearches(state.recentSearches);
  renderRecentSearches();
}

function clearRecentSearches() {
  state.recentSearches = [];
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch (error) {
    console.warn('Unable to clear recent searches:', error);
  }
  renderRecentSearches();
}

function loadSavedTemperatureUnit() {
  try {
    const saved = window.localStorage.getItem(TEMP_UNIT_KEY);
    return saved === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
}

function saveTemperatureUnit(unit) {
  try {
    window.localStorage.setItem(TEMP_UNIT_KEY, unit);
  } catch {
    // Ignore storage quota / privacy mode errors cleanly.
  }
}

/* ==========================================================================
   Request Lifecycle, Loading & Error UI
   ========================================================================== */

/**
 * Cancels any pending HTTP request and issues a fresh AbortController + token
 * so stale responses can never overwrite newer searches.
 */
function beginNewRequest() {
  if (state.activeAbortController) {
    state.activeAbortController.abort();
  }
  const controller = new AbortController();
  state.activeAbortController = controller;
  state.activeRequestToken += 1;

  return {
    controller,
    token: state.activeRequestToken
  };
}

function setControlsDisabled(disabled) {
  if (dom.searchBtn) dom.searchBtn.disabled = disabled;
  if (dom.refreshBtn) dom.refreshBtn.disabled = disabled;
}

export function showLoading(message) {
  state.status = 'loading';
  state.error = null;
  setControlsDisabled(true);

  dom.statusBanner.hidden = false;
  dom.statusBanner.classList.remove('is-error');
  dom.statusBanner.classList.add('is-loading');
  dom.statusSpinner.hidden = false;
  dom.statusErrorIcon.hidden = true;
  dom.retryBtn.hidden = true;
  dom.statusMessage.textContent = message;
}

export function showError(message, options = {}) {
  const { retryable = false, retryAction = null } = options;

  state.status = 'error';
  state.error = { message, retryable, retryAction };
  state.lastRetryAction = retryAction;
  setControlsDisabled(false);

  // If weather was previously rendered, mark it clearly as stale rather than hiding it silently.
  if (state.weather) {
    state.isStale = true;
    dom.staleIndicator.hidden = false;
  }

  dom.statusBanner.hidden = false;
  dom.statusBanner.classList.remove('is-loading');
  dom.statusBanner.classList.add('is-error');
  dom.statusSpinner.hidden = true;
  dom.statusErrorIcon.hidden = false;
  dom.statusMessage.textContent = message;
  dom.retryBtn.hidden = !(retryable && typeof retryAction === 'function');
}

function clearStatusBanner() {
  dom.statusBanner.hidden = true;
  dom.statusBanner.classList.remove('is-loading', 'is-error');
  dom.statusSpinner.hidden = true;
  dom.statusErrorIcon.hidden = true;
  dom.retryBtn.hidden = true;
  dom.statusMessage.textContent = '';
  setControlsDisabled(false);
}

function showValidationError(message) {
  if (!message) {
    dom.validationMessage.hidden = true;
    dom.validationMessage.textContent = '';
    dom.searchInput.removeAttribute('aria-invalid');
    return;
  }
  dom.validationMessage.textContent = message;
  dom.validationMessage.hidden = false;
  dom.searchInput.setAttribute('aria-invalid', 'true');
}

/* ==========================================================================
   Asynchronous Weather Workflows
   ========================================================================== */

/**
 * Step 1 -> Step 7: Validates city input, calls the Geocoding API,
 * handles single vs. multiple matching locations, and fetches weather.
 *
 * @param {string} cityName
 */
export async function loadWeatherForCity(cityName, { autoSelectFirst = false } = {}) {
  const validation = validateCityInput(cityName);
  if (!validation.valid) {
    showValidationError(validation.errorMessage);
    dom.searchInput.focus();
    return;
  }

  showValidationError('');
  const { controller, token } = beginNewRequest();
  showLoading(`Searching locations for "${validation.query}"...`);

  try {
    const matches = await searchCities(validation.query, {
      signal: controller.signal
    });

    // Guard against stale async completion.
    if (token !== state.activeRequestToken) return;

    state.cityMatches = matches;

    if (matches.length === 1 || autoSelectFirst) {
      // Single unambiguous match (or initial startup default): proceed to Forecast API.
      dom.cityResultsPanel.hidden = true;
      await fetchAndRenderLocation(matches[0], controller, token);
    } else {
      // Multiple matches: let the user select the intended city/region/country.
      clearStatusBanner();
      state.status = state.weather ? 'success' : 'idle';
      renderCityResults(matches, validation.query);
      updateVisibilityStates();
    }
  } catch (error) {
    if (token !== state.activeRequestToken) return;
    if (error instanceof ApiError && error.code === 'ABORTED') return;

    console.error('City search failed:', error);
    const userMsg =
      error instanceof ApiError
        ? error.userMessage
        : 'Unable to search for that city right now. Please try again.';
    const canRetry = error instanceof ApiError ? error.retryable : true;

    showError(userMsg, {
      retryable: canRetry,
      retryAction: () => loadWeatherForCity(validation.query, { autoSelectFirst })
    });
    updateVisibilityStates();
  } finally {
    if (token === state.activeRequestToken && state.activeAbortController === controller) {
      state.activeAbortController = null;
      setControlsDisabled(false);
    }
  }
}

/**
 * Fetches forecast data for a selected city object (with coordinates)
 * and updates state + DOM.
 */
async function selectLocationAndFetchWeather(location) {
  const { controller, token } = beginNewRequest();
  dom.cityResultsPanel.hidden = true;
  await fetchAndRenderLocation(location, controller, token);
}

/**
 * Shared async routine that queries the Open-Meteo Forecast API for a location,
 * updates state, saves recent history, and renders all dashboard sections.
 */
async function fetchAndRenderLocation(location, controller, token) {
  showLoading(`Loading weather forecast for ${location.name}...`);

  try {
    const weatherData = await fetchWeather(location.latitude, location.longitude, {
      signal: controller.signal
    });

    if (token !== state.activeRequestToken) return;

    state.selectedCity = {
      ...location,
      timezone: weatherData.timezone || location.timezone || ''
    };
    state.weather = weatherData;
    state.status = 'success';
    state.error = null;
    state.isStale = false;
    state.lastFetchedAt = new Date();

    saveRecentSearch(state.selectedCity);
    clearStatusBanner();
    renderDashboard();
    updateVisibilityStates();
  } catch (error) {
    if (token !== state.activeRequestToken) return;
    if (error instanceof ApiError && error.code === 'ABORTED') return;

    console.error('Weather forecast request failed:', error);
    const userMsg =
      error instanceof ApiError
        ? error.userMessage
        : 'Weather data is temporarily unavailable.';
    const canRetry = error instanceof ApiError ? error.retryable : true;

    showError(userMsg, {
      retryable: canRetry,
      retryAction: () => selectLocationAndFetchWeather(location)
    });
    updateVisibilityStates();
  } finally {
    if (token === state.activeRequestToken && state.activeAbortController === controller) {
      state.activeAbortController = null;
      setControlsDisabled(false);
    }
  }
}

/**
 * Refreshes weather data for the currently selected city using its stored
 * coordinates—without repeating the geocoding API request.
 */
export async function refreshWeather() {
  if (!state.selectedCity) return;
  const { controller, token } = beginNewRequest();
  await fetchAndRenderLocation(state.selectedCity, controller, token);
}

/* ==========================================================================
   Dynamic DOM Rendering Functions (Using Safe textContent)
   ========================================================================== */

function updateVisibilityStates() {
  const hasWeather = Boolean(state.weather && state.selectedCity);
  dom.dashboardContent.hidden = !hasWeather;
  dom.emptyState.hidden = hasWeather;
}

export function renderCityResults(matches, queryLabel = '') {
  dom.cityResultsList.replaceChildren();

  if (!Array.isArray(matches) || matches.length === 0) {
    dom.cityResultsPanel.hidden = true;
    return;
  }

  dom.cityResultsHeading.textContent = queryLabel
    ? `Select a matching location for "${queryLabel}" (${matches.length} found)`
    : `Select a matching location (${matches.length} found)`;

  matches.forEach((city) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'city-result-btn';

    const leftBlock = document.createElement('span');
    const nameEl = document.createElement('span');
    nameEl.className = 'city-result-name';
    nameEl.textContent = city.name;

    const metaEl = document.createElement('span');
    metaEl.className = 'city-result-meta';
    metaEl.textContent = ` · ${formatCityLocationLine(city)}`;

    leftBlock.append(nameEl, metaEl);

    const coordsEl = document.createElement('span');
    coordsEl.className = 'city-result-coords';
    coordsEl.textContent = `${city.latitude.toFixed(2)}°, ${city.longitude.toFixed(2)}°`;

    btn.append(leftBlock, coordsEl);
    btn.addEventListener('click', () => {
      selectLocationAndFetchWeather(city);
    });

    li.appendChild(btn);
    dom.cityResultsList.appendChild(li);
  });

  dom.cityResultsPanel.hidden = false;
}

function renderRecentSearches() {
  dom.recentList.replaceChildren();

  if (state.recentSearches.length === 0) {
    dom.recentContainer.hidden = true;
    return;
  }

  state.recentSearches.forEach((city) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-chip';
    const label = city.country ? `${city.name}, ${city.country}` : city.name;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      dom.searchInput.value = city.name;
      showValidationError('');
      selectLocationAndFetchWeather(city);
    });
    dom.recentList.appendChild(btn);
  });

  dom.recentContainer.hidden = false;
}

function renderTimestamps() {
  const { weather, lastFetchedAt, isStale } = state;
  dom.staleIndicator.hidden = !isStale;

  if (weather?.current?.time) {
    const apiTimeFormatted = formatCityLocalString(weather.current.time, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    const tzAbbr = weather.timezoneAbbreviation ? ` ${weather.timezoneAbbreviation}` : '';
    dom.apiTimestamp.textContent = `API weather data: ${apiTimeFormatted}${tzAbbr}`;
  } else {
    dom.apiTimestamp.textContent = 'API weather data: Unavailable';
  }

  if (lastFetchedAt instanceof Date) {
    const fetchedFormatted = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(lastFetchedAt);
    dom.fetchedTimestamp.textContent = `Last fetched: ${fetchedFormatted}`;
  } else {
    dom.fetchedTimestamp.textContent = 'Last fetched: —';
  }
}

export function renderCurrentWeather() {
  const { selectedCity, weather } = state;
  if (!selectedCity || !weather) return;

  const { current, daily, timezone, utcOffsetSeconds } = weather;
  const condition = getWeatherDescription(current.weatherCode, current.isDay);

  dom.currentCityName.textContent = selectedCity.name;
  dom.currentRegionCountry.textContent = formatCityLocationLine(selectedCity);
  dom.currentLocalTime.textContent = `City local time: ${formatSelectedCityCurrentClock(
    timezone,
    utcOffsetSeconds
  )}`;

  dom.currentIconSlot.replaceChildren(
    createWeatherIconElement(current.weatherCode, current.isDay, 'weather-svg')
  );

  dom.currentTemperature.textContent = formatTemperature(current.temperature);
  dom.currentConditionText.textContent = condition.label;

  dom.currentFeelsLike.textContent = formatTemperature(current.apparentTemperature);
  const today = daily[0];
  dom.currentHigh.textContent = today ? formatTemperature(today.tempMax) : 'Unavailable';
  dom.currentLow.textContent = today ? formatTemperature(today.tempMin) : 'Unavailable';
  dom.currentCoords.textContent = `${selectedCity.latitude.toFixed(2)}°, ${selectedCity.longitude.toFixed(2)}°`;
}

/**
 * Helper to create a clean SVG icon for metric card headers using static templates.
 */
function createMetricHeaderIcon(svgPathMarkup) {
  const span = document.createElement('span');
  span.className = 'metric-icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svgPathMarkup}</svg>`;
  return span;
}

export function renderWeatherMetrics() {
  const { weather } = state;
  if (!weather) return;

  const { current, daily } = weather;
  const today = daily[0];

  const sunriseFormatted = today?.sunrise
    ? formatCityLocalString(today.sunrise, { hour: '2-digit', minute: '2-digit' })
    : 'Unavailable';
  const sunsetFormatted = today?.sunset
    ? formatCityLocalString(today.sunset, { hour: '2-digit', minute: '2-digit' })
    : 'Unavailable';

  const windDirFormatted = formatWindDirection(current.windDirection);

  const metrics = [
    {
      label: 'Humidity',
      value: isValidNumber(current.humidity)
        ? `${Math.round(current.humidity)}${current.units.humidity}`
        : 'Unavailable',
      sub: 'Relative humidity at 2m',
      icon: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>'
    },
    {
      label: 'Wind Speed',
      value: isValidNumber(current.windSpeed)
        ? `${current.windSpeed.toFixed(1)} ${current.units.windSpeed}`
        : 'Unavailable',
      sub: 'Sustained speed at 10m',
      icon: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>'
    },
    {
      label: 'Wind Direction',
      value: windDirFormatted ?? 'Unavailable',
      sub: 'Meteorological bearing',
      icon: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>'
    },
    {
      label: 'Feels Like',
      value: formatTemperature(current.apparentTemperature),
      sub: 'Apparent temperature',
      icon: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>'
    },
    {
      label: 'Atmospheric Pressure',
      value: isValidNumber(current.pressure)
        ? `${Math.round(current.pressure)} ${current.units.pressure}`
        : 'Unavailable',
      sub: 'Surface air pressure',
      icon: '<circle cx="12" cy="12" r="10"/><path d="m12 12 4-2"/><path d="M12 6v2"/>'
    },
    {
      label: 'Precipitation',
      value: isValidNumber(current.precipitation)
        ? `${current.precipitation.toFixed(1)} ${current.units.precipitation}`
        : 'Unavailable',
      sub: 'Current interval total',
      icon: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M8 19v2"/><path d="M12 19v2"/><path d="M16 19v2"/>'
    },
    {
      label: 'Cloud Cover',
      value: isValidNumber(current.cloudCover)
        ? `${Math.round(current.cloudCover)}${current.units.cloudCover}`
        : 'Unavailable',
      sub: 'Total sky cloud fraction',
      icon: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>'
    },
    {
      label: 'Sunrise & Sunset',
      value: sunriseFormatted === 'Unavailable' && sunsetFormatted === 'Unavailable'
        ? 'Unavailable'
        : `${sunriseFormatted} / ${sunsetFormatted}`,
      sub: 'Local daylight window',
      icon: '<path d="M12 2v4"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>'
    }
  ];

  dom.metricsGrid.replaceChildren();

  metrics.forEach((metric) => {
    const card = document.createElement('article');
    card.className = 'metric-card';

    const header = document.createElement('div');
    header.className = 'metric-header';

    const label = document.createElement('span');
    label.className = 'metric-label';
    label.textContent = metric.label;

    header.append(label, createMetricHeaderIcon(metric.icon));

    const value = document.createElement('p');
    value.className = 'metric-value';
    value.textContent = metric.value;

    const sub = document.createElement('p');
    sub.className = 'metric-sub';
    sub.textContent = metric.sub;

    card.append(header, value, sub);
    dom.metricsGrid.appendChild(card);
  });
}

/**
 * Renders a responsive Canvas line chart of the upcoming 24-hour temperatures.
 * Adapts automatically to Light/Dark CSS custom properties and °C/°F toggle.
 */
function renderHourlyChart() {
  const canvas = dom.hourlyCanvas;
  if (!canvas || !state.weather) return;

  const hours = state.weather.hourly;
  const validPoints = hours
    .map((item, idx) => ({
      idx,
      time: item.time,
      temp: convertTemperature(item.temperature)
    }))
    .filter((pt) => isValidNumber(pt.temp));

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(280, Math.floor(rect.width));
  const height = Math.max(150, Math.floor(rect.height));

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (validPoints.length < 2) return;

  const styles = getComputedStyle(document.documentElement);
  const lineColor = styles.getPropertyValue('--chart-line').trim() || '#0284c7';
  const fillColor = styles.getPropertyValue('--chart-fill').trim() || 'rgba(2,132,199,0.12)';
  const gridColor = styles.getPropertyValue('--chart-grid').trim() || 'rgba(15,23,42,0.08)';
  const labelColor = styles.getPropertyValue('--chart-label').trim() || '#475569';

  const padLeft = 38;
  const padRight = 16;
  const padTop = 20;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const temps = validPoints.map((p) => p.temp);
  let minT = Math.min(...temps);
  let maxT = Math.max(...temps);
  if (maxT - minT < 2) {
    minT -= 1;
    maxT += 1;
  }

  const getX = (index) => padLeft + (index / (hours.length - 1)) * plotW;
  const getY = (temp) => padTop + ((maxT - temp) / (maxT - minT)) * plotH;

  // Horizontal reference grid lines (min, mid, max)
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillStyle = labelColor;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  [minT, (minT + maxT) / 2, maxT].forEach((val) => {
    const y = getY(val);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(width - padRight, y);
    ctx.stroke();
    ctx.fillText(`${Math.round(val)}°`, padLeft - 8, y);
  });

  // Area fill beneath temperature curve
  ctx.beginPath();
  validPoints.forEach((pt, i) => {
    const x = getX(pt.idx);
    const y = getY(pt.temp);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineTo(getX(validPoints[validPoints.length - 1].idx), padTop + plotH);
  ctx.lineTo(getX(validPoints[0].idx), padTop + plotH);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();

  // Temperature curve stroke
  ctx.beginPath();
  validPoints.forEach((pt, i) => {
    const x = getX(pt.idx);
    const y = getY(pt.temp);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // X-axis time markers every 4 hours
  ctx.fillStyle = labelColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  validPoints.forEach((pt) => {
    if (pt.idx % 4 === 0 || pt.idx === hours.length - 1) {
      const x = getX(pt.idx);
      const timeLabel = formatCityLocalString(pt.time, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      ctx.fillText(timeLabel, x, padTop + plotH + 8);
    }
  });
}

export function renderHourlyForecast() {
  const { weather } = state;
  if (!weather) return;

  dom.hourlyList.replaceChildren();

  if (weather.hourly.length === 0) {
    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'section-caption';
    emptyMsg.textContent = 'Hourly forecast data is unavailable for this location.';
    dom.hourlyList.appendChild(emptyMsg);
    return;
  }

  // Approximate daytime from sunrise/sunset if available, or 06:00–18:59 local hour.
  weather.hourly.forEach((slot) => {
    const item = document.createElement('div');
    item.className = 'hourly-item';
    item.setAttribute('role', 'listitem');

    const hourNumber = Number(slot.time.slice(11, 13));
    const slotIsDay = Number.isFinite(hourNumber) ? hourNumber >= 6 && hourNumber < 19 : true;
    const condition = getWeatherDescription(slot.weatherCode, slotIsDay);

    const timeEl = document.createElement('span');
    timeEl.className = 'hourly-time';
    timeEl.textContent = formatCityLocalString(slot.time, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });

    const iconWrap = document.createElement('div');
    iconWrap.className = 'hourly-icon';
    iconWrap.appendChild(createWeatherIconElement(slot.weatherCode, slotIsDay, 'weather-svg'));

    const srCondition = document.createElement('span');
    srCondition.className = 'sr-only';
    srCondition.textContent = condition.label;

    const tempEl = document.createElement('span');
    tempEl.className = 'hourly-temp';
    tempEl.textContent = formatTemperature(slot.temperature);

    const precipEl = document.createElement('span');
    precipEl.className = 'hourly-precip';
    precipEl.textContent = isValidNumber(slot.precipitationProbability)
      ? `${Math.round(slot.precipitationProbability)}% rain`
      : '—';

    item.append(timeEl, iconWrap, srCondition, tempEl, precipEl);
    dom.hourlyList.appendChild(item);
  });

  renderHourlyChart();
}

export function renderDailyForecast() {
  const { weather } = state;
  if (!weather) return;

  dom.dailyGrid.replaceChildren();

  if (weather.daily.length === 0) {
    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'section-caption';
    emptyMsg.style.padding = '20px';
    emptyMsg.textContent = 'Seven-day forecast data is unavailable for this location.';
    dom.dailyGrid.appendChild(emptyMsg);
    return;
  }

  // Compute weekly min/max envelope to scale visual temperature range bars proportionally.
  const allMins = weather.daily.map((d) => d.tempMin).filter(isValidNumber);
  const allMaxs = weather.daily.map((d) => d.tempMax).filter(isValidNumber);
  const weekMin = allMins.length > 0 ? Math.min(...allMins) : 0;
  const weekMax = allMaxs.length > 0 ? Math.max(...allMaxs) : 1;
  const totalSpan = Math.max(1, weekMax - weekMin);

  weather.daily.forEach((day, index) => {
    const row = document.createElement('div');
    row.className = 'daily-row';
    row.setAttribute('role', 'listitem');

    // Date & weekday column
    const dateCol = document.createElement('div');
    dateCol.className = 'daily-date-col';

    const weekdayEl = document.createElement('span');
    weekdayEl.className = 'daily-weekday';
    weekdayEl.textContent =
      index === 0
        ? 'Today'
        : formatCityLocalString(day.date, { weekday: 'long' });

    const dateEl = document.createElement('span');
    dateEl.className = 'daily-date';
    dateEl.textContent = formatCityLocalString(day.date, {
      month: 'short',
      day: 'numeric'
    });

    dateCol.append(weekdayEl, dateEl);

    // Condition & icon column
    const condCol = document.createElement('div');
    condCol.className = 'daily-cond-col';
    const condition = getWeatherDescription(day.weatherCode, true);

    const iconWrap = document.createElement('div');
    iconWrap.className = 'daily-icon';
    iconWrap.appendChild(createWeatherIconElement(day.weatherCode, true, 'weather-svg'));

    const condText = document.createElement('span');
    condText.className = 'daily-cond-text';
    condText.textContent = condition.label;

    condCol.append(iconWrap, condText);

    // Precipitation probability column
    const precipCol = document.createElement('div');
    precipCol.className = 'daily-precip-col';
    precipCol.textContent = isValidNumber(day.precipitationProbabilityMax)
      ? `${Math.round(day.precipitationProbabilityMax)}% precip`
      : 'Unavailable';

    // Temperature min / range bar / max column
    const tempCol = document.createElement('div');
    tempCol.className = 'daily-temp-col';

    const lowEl = document.createElement('span');
    lowEl.className = 'daily-low';
    lowEl.textContent = formatTemperature(day.tempMin);

    const barTrack = document.createElement('div');
    barTrack.className = 'daily-bar-track';
    barTrack.setAttribute('aria-hidden', 'true');

    if (isValidNumber(day.tempMin) && isValidNumber(day.tempMax)) {
      const barFill = document.createElement('div');
      barFill.className = 'daily-bar-fill';
      const leftPct = ((day.tempMin - weekMin) / totalSpan) * 100;
      const widthPct = Math.max(8, ((day.tempMax - day.tempMin) / totalSpan) * 100);
      barFill.style.left = `${leftPct.toFixed(1)}%`;
      barFill.style.width = `${Math.min(100 - leftPct, widthPct).toFixed(1)}%`;
      barTrack.appendChild(barFill);
    }

    const highEl = document.createElement('span');
    highEl.className = 'daily-high';
    highEl.textContent = formatTemperature(day.tempMax);

    tempCol.append(lowEl, barTrack, highEl);

    row.append(dateCol, condCol, precipCol, tempCol);
    dom.dailyGrid.appendChild(row);
  });
}

function renderDashboard() {
  renderTimestamps();
  renderCurrentWeather();
  renderWeatherMetrics();
  renderHourlyForecast();
  renderDailyForecast();
}

function updateTemperatureUnit(unit) {
  if (unit !== 'C' && unit !== 'F') return;
  state.temperatureUnit = unit;
  saveTemperatureUnit(unit);

  const isCelsius = unit === 'C';
  dom.unitCBtn.classList.toggle('is-active', isCelsius);
  dom.unitCBtn.setAttribute('aria-pressed', String(isCelsius));
  dom.unitFBtn.classList.toggle('is-active', !isCelsius);
  dom.unitFBtn.setAttribute('aria-pressed', String(!isCelsius));

  if (state.weather) {
    renderDashboard();
  }
}

/* ==========================================================================
   Event Listeners & App Initialization
   ========================================================================== */

export function initializeEventListeners() {
  // Search form submit (handles both Search button click and pressing Enter)
  dom.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    loadWeatherForCity(dom.searchInput.value);
  });

  // Clear inline validation feedback as soon as the user edits the input
  dom.searchInput.addEventListener('input', () => {
    if (!dom.validationMessage.hidden) {
      showValidationError('');
    }
  });

  // Sample city quick-lookup buttons
  dom.sampleCities.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-city]');
    if (!button) return;
    const cityName = button.getAttribute('data-city');
    if (!cityName) return;
    dom.searchInput.value = cityName;
    loadWeatherForCity(cityName);
  });

  // Clear recent search history
  dom.clearHistoryBtn.addEventListener('click', () => {
    clearRecentSearches();
  });

  // Dismiss multi-city selection list
  dom.dismissResultsBtn.addEventListener('click', () => {
    dom.cityResultsPanel.hidden = true;
  });

  // Refresh Weather button (uses existing coordinates)
  dom.refreshBtn.addEventListener('click', () => {
    refreshWeather();
  });

  // Retry button on recoverable error banner
  dom.retryBtn.addEventListener('click', () => {
    if (typeof state.lastRetryAction === 'function') {
      state.lastRetryAction();
    }
  });

  // Temperature unit toggle (°C / °F)
  dom.unitCBtn.addEventListener('click', () => updateTemperatureUnit('C'));
  dom.unitFBtn.addEventListener('click', () => updateTemperatureUnit('F'));

  // Redraw Canvas chart cleanly when viewport width changes
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (state.weather) {
        renderHourlyChart();
      }
    }, 120);
  });
}

export function initializeApp() {
  cacheDomElements();

  state.theme = initializeTheme(dom.themeToggle, (nextTheme) => {
    state.theme = nextTheme;
    if (state.weather) {
      renderHourlyChart();
    }
  });

  state.temperatureUnit = loadSavedTemperatureUnit();
  updateTemperatureUnit(state.temperatureUnit);

  state.recentSearches = loadRecentSearches();
  renderRecentSearches();
  initializeEventListeners();

  // Load either the most recent saved city (via live API) or New Delhi by default.
  if (state.recentSearches.length > 0) {
    const latest = state.recentSearches[0];
    dom.searchInput.value = latest.name;
    selectLocationAndFetchWeather(latest);
  } else {
    loadWeatherForCity(DEFAULT_CITY, { autoSelectFirst: true });
  }
}

// Start application once the DOM is ready.
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
  } else {
    initializeApp();
  }
}
