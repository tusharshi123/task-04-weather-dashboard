/**
 * Weather Condition Mapping & Custom SVG Icon Library
 * ---------------------------------------------------
 * Maps numeric WMO (World Meteorological Organization) weather codes returned
 * by Open-Meteo to accessible text descriptions and crisp inline SVG illustrations.
 *
 * Security note: All SVG strings below are static, trusted constants keyed by
 * internal icon identifiers. No API strings or user input are ever interpolated
 * into SVG markup.
 */

/**
 * Complete WMO Weather interpretation code table used by Open-Meteo.
 * Reference: https://open-meteo.com/en/docs
 */
const WMO_CODE_TABLE = Object.freeze({
  0: { label: 'Clear sky', category: 'clear', icon: 'clear' },
  1: { label: 'Mainly clear', category: 'clear', icon: 'mainly-clear' },
  2: { label: 'Partly cloudy', category: 'cloudy', icon: 'partly-cloudy' },
  3: { label: 'Overcast', category: 'cloudy', icon: 'overcast' },
  45: { label: 'Fog', category: 'fog', icon: 'fog' },
  48: { label: 'Depositing rime fog', category: 'fog', icon: 'fog' },
  51: { label: 'Light drizzle', category: 'drizzle', icon: 'drizzle' },
  53: { label: 'Moderate drizzle', category: 'drizzle', icon: 'drizzle' },
  55: { label: 'Dense drizzle', category: 'drizzle', icon: 'drizzle' },
  56: { label: 'Light freezing drizzle', category: 'drizzle', icon: 'freezing-rain' },
  57: { label: 'Dense freezing drizzle', category: 'drizzle', icon: 'freezing-rain' },
  61: { label: 'Slight rain', category: 'rain', icon: 'rain-light' },
  63: { label: 'Moderate rain', category: 'rain', icon: 'rain' },
  65: { label: 'Heavy rain', category: 'rain', icon: 'rain-heavy' },
  66: { label: 'Light freezing rain', category: 'rain', icon: 'freezing-rain' },
  67: { label: 'Heavy freezing rain', category: 'rain', icon: 'freezing-rain' },
  71: { label: 'Slight snow fall', category: 'snow', icon: 'snow' },
  73: { label: 'Moderate snow fall', category: 'snow', icon: 'snow' },
  75: { label: 'Heavy snow fall', category: 'snow', icon: 'snow-heavy' },
  77: { label: 'Snow grains', category: 'snow', icon: 'snow' },
  80: { label: 'Slight rain showers', category: 'showers', icon: 'showers' },
  81: { label: 'Moderate rain showers', category: 'showers', icon: 'showers' },
  82: { label: 'Violent rain showers', category: 'showers', icon: 'rain-heavy' },
  85: { label: 'Slight snow showers', category: 'snow', icon: 'snow' },
  86: { label: 'Heavy snow showers', category: 'snow', icon: 'snow-heavy' },
  95: { label: 'Thunderstorm', category: 'thunderstorm', icon: 'thunderstorm' },
  96: { label: 'Thunderstorm with slight hail', category: 'thunderstorm', icon: 'thunderstorm-hail' },
  99: { label: 'Thunderstorm with heavy hail', category: 'thunderstorm', icon: 'thunderstorm-hail' }
});

/**
 * Static, trusted SVG icon templates with clear semantic visual metaphors
 * for day and night conditions.
 */
const SVG_TEMPLATES = Object.freeze({
  'clear-day': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="13" fill="#F59E0B" />
      <g stroke="#F59E0B" stroke-width="3" stroke-linecap="round">
        <line x1="32" y1="7" x2="32" y2="13" />
        <line x1="32" y1="51" x2="32" y2="57" />
        <line x1="7" y1="32" x2="13" y2="32" />
        <line x1="51" y1="32" x2="57" y2="32" />
        <line x1="14.3" y1="14.3" x2="18.6" y2="18.6" />
        <line x1="45.4" y1="45.4" x2="49.7" y2="49.7" />
        <line x1="49.7" y1="14.3" x2="45.4" y2="18.6" />
        <line x1="18.6" y1="45.4" x2="14.3" y2="49.7" />
      </g>
    </svg>`,

  'clear-night': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M40.5 45.2C31.7 45.2 24.5 38 24.5 29.2C24.5 23.6 27.4 18.7 31.8 15.8C22.4 16.5 15 24.4 15 34C15 44.1 23.2 52.2 33.3 52.2C41.4 52.2 48.3 46.9 50.7 39.6C47.8 43 44.4 45.2 40.5 45.2Z" fill="#60A5FA" stroke="#3B82F6" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="46" cy="18" r="2" fill="#93C5FD" />
      <circle cx="51" cy="26" r="1.5" fill="#93C5FD" />
    </svg>`,

  'partly-cloudy-day': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="10" fill="#F59E0B" />
      <g stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round">
        <line x1="24" y1="8" x2="24" y2="11" />
        <line x1="8" y1="24" x2="11" y2="24" />
        <line x1="12.7" y1="12.7" x2="14.8" y2="14.8" />
        <line x1="35.3" y1="12.7" x2="33.2" y2="14.8" />
      </g>
      <path d="M46 34H44.7C43.7 28.9 39.2 25 33.8 25C28.8 25 24.5 28.4 23.2 33C22.6 32.8 21.9 32.7 21.2 32.7C16.7 32.7 13 36.4 13 40.9C13 45.4 16.7 49 21.2 49H46C50.1 49 53.5 45.6 53.5 41.5C53.5 37.4 50.1 34 46 34Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
    </svg>`,

  'partly-cloudy-night': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M27.8 30.8C22.5 30.8 18.2 26.5 18.2 21.2C18.2 17.9 19.9 15 22.5 13.3C17 13.8 12.6 18.4 12.6 24C12.6 30 17.4 34.8 23.4 34.8C28.2 34.8 32.2 31.7 33.7 27.4C32 29.5 30 30.8 27.8 30.8Z" fill="#60A5FA" />
      <path d="M46 35H44.7C43.7 29.9 39.2 26 33.8 26C28.8 26 24.5 29.4 23.2 34C22.6 33.8 21.9 33.7 21.2 33.7C16.7 33.7 13 37.4 13 41.9C13 46.4 16.7 50 21.2 50H46C50.1 50 53.5 46.6 53.5 42.5C53.5 38.4 50.1 35 46 35Z" fill="#94A3B8" stroke="#64748B" stroke-width="2"/>
    </svg>`,

  overcast: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M47 29H45.8C44.7 23.3 39.8 19 33.8 19C28.4 19 23.8 22.7 22.4 27.7C21.7 27.5 20.9 27.4 20.1 27.4C15.1 27.4 11 31.5 11 36.5C11 41.5 15.1 45.5 20.1 45.5H47C51.4 45.5 55 41.9 55 37.5C55 32.8 51.4 29 47 29Z" fill="#94A3B8" stroke="#64748B" stroke-width="2"/>
    </svg>`,

  fog: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M45 27H44C43 22.4 39 19 34.2 19C29.8 19 26 22 24.9 26.1C24.3 25.9 23.7 25.8 23 25.8C18.8 25.8 15.5 29.1 15.5 33.3C15.5 33.9 15.6 34.4 15.7 35H48.5C50.7 34.2 52 32.2 52 29.8C52 28.2 50.6 27 45 27Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
      <g stroke="#64748B" stroke-width="3" stroke-linecap="round">
        <line x1="12" y1="41" x2="52" y2="41" />
        <line x1="16" y1="47" x2="48" y2="47" />
        <line x1="20" y1="53" x2="44" y2="53" />
      </g>
    </svg>`,

  drizzle: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 27H44.9C43.9 21.9 39.4 18 34 18C29 18 24.7 21.4 23.4 26C22.8 25.8 22.1 25.7 21.4 25.7C16.9 25.7 13.2 29.4 13.2 33.9C13.2 38.4 16.9 42 21.4 42H46C50.1 42 53.5 38.6 53.5 34.5C53.5 30.4 50.1 27 46 27Z" fill="#94A3B8" stroke="#64748B" stroke-width="2"/>
      <g stroke="#0EA5E9" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="2 5">
        <line x1="23" y1="47" x2="21" y2="55" />
        <line x1="33" y1="47" x2="31" y2="55" />
        <line x1="43" y1="47" x2="41" y2="55" />
      </g>
    </svg>`,

  rain: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 26H44.9C43.9 20.9 39.4 17 34 17C29 17 24.7 20.4 23.4 25C22.8 24.8 22.1 24.7 21.4 24.7C16.9 24.7 13.2 28.4 13.2 32.9C13.2 37.4 16.9 41 21.4 41H46C50.1 41 53.5 37.6 53.5 33.5C53.5 29.4 50.1 26 46 26Z" fill="#94A3B8" stroke="#64748B" stroke-width="2"/>
      <g stroke="#0284C7" stroke-width="3" stroke-linecap="round">
        <line x1="23" y1="46" x2="19" y2="55" />
        <line x1="33" y1="46" x2="29" y2="55" />
        <line x1="43" y1="46" x2="39" y2="55" />
      </g>
    </svg>`,

  'rain-heavy': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 25H44.9C43.9 19.9 39.4 16 34 16C29 16 24.7 19.4 23.4 24C22.8 23.8 22.1 23.7 21.4 23.7C16.9 23.7 13.2 27.4 13.2 31.9C13.2 36.4 16.9 40 21.4 40H46C50.1 40 53.5 36.6 53.5 32.5C53.5 28.4 50.1 25 46 25Z" fill="#64748B" stroke="#475569" stroke-width="2"/>
      <g stroke="#0284C7" stroke-width="3" stroke-linecap="round">
        <line x1="20" y1="45" x2="15" y2="56" />
        <line x1="28" y1="45" x2="23" y2="56" />
        <line x1="36" y1="45" x2="31" y2="56" />
        <line x1="44" y1="45" x2="39" y2="56" />
      </g>
    </svg>`,

  showers: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <circle cx="22" cy="21" r="8" fill="#F59E0B" />
      <path d="M46 27H44.9C43.9 21.9 39.4 18 34 18C29 18 24.7 21.4 23.4 26C22.8 25.8 22.1 25.7 21.4 25.7C16.9 25.7 13.2 29.4 13.2 33.9C13.2 38.4 16.9 42 21.4 42H46C50.1 42 53.5 38.6 53.5 34.5C53.5 30.4 50.1 27 46 27Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
      <g stroke="#0284C7" stroke-width="2.8" stroke-linecap="round">
        <line x1="24" y1="47" x2="21" y2="55" />
        <line x1="34" y1="47" x2="31" y2="55" />
        <line x1="44" y1="47" x2="41" y2="55" />
      </g>
    </svg>`,

  'freezing-rain': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 26H44.9C43.9 20.9 39.4 17 34 17C29 17 24.7 20.4 23.4 25C22.8 24.8 22.1 24.7 21.4 24.7C16.9 24.7 13.2 28.4 13.2 32.9C13.2 37.4 16.9 41 21.4 41H46C50.1 41 53.5 37.6 53.5 33.5C53.5 29.4 50.1 26 46 26Z" fill="#94A3B8" stroke="#64748B" stroke-width="2"/>
      <line x1="24" y1="46" x2="21" y2="55" stroke="#0284C7" stroke-width="2.8" stroke-linecap="round" />
      <circle cx="34" cy="50" r="3" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.5" />
      <line x1="44" y1="46" x2="41" y2="55" stroke="#0284C7" stroke-width="2.8" stroke-linecap="round" />
    </svg>`,

  snow: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 26H44.9C43.9 20.9 39.4 17 34 17C29 17 24.7 20.4 23.4 25C22.8 24.8 22.1 24.7 21.4 24.7C16.9 24.7 13.2 28.4 13.2 32.9C13.2 37.4 16.9 41 21.4 41H46C50.1 41 53.5 37.6 53.5 33.5C53.5 29.4 50.1 26 46 26Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
      <g fill="#38BDF8">
        <circle cx="22" cy="49" r="2.6" />
        <circle cx="32" cy="53" r="2.6" />
        <circle cx="42" cy="49" r="2.6" />
      </g>
    </svg>`,

  'snow-heavy': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 25H44.9C43.9 19.9 39.4 16 34 16C29 16 24.7 19.4 23.4 24C22.8 23.8 22.1 23.7 21.4 23.7C16.9 23.7 13.2 27.4 13.2 31.9C13.2 36.4 16.9 40 21.4 40H46C50.1 40 53.5 36.6 53.5 32.5C53.5 28.4 50.1 25 46 25Z" fill="#94A3B8" stroke="#64748B" stroke-width="2"/>
      <g fill="#38BDF8">
        <circle cx="19" cy="47" r="2.6" />
        <circle cx="28" cy="54" r="2.6" />
        <circle cx="37" cy="47" r="2.6" />
        <circle cx="45" cy="54" r="2.6" />
      </g>
    </svg>`,

  thunderstorm: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 25H44.9C43.9 19.9 39.4 16 34 16C29 16 24.7 19.4 23.4 24C22.8 23.8 22.1 23.7 21.4 23.7C16.9 23.7 13.2 27.4 13.2 31.9C13.2 36.4 16.9 40 21.4 40H46C50.1 40 53.5 36.6 53.5 32.5C53.5 28.4 50.1 25 46 25Z" fill="#64748B" stroke="#475569" stroke-width="2"/>
      <path d="M34 40L27 50H33L30 58L41 46H35L38 40H34Z" fill="#FBBF24" stroke="#D97706" stroke-width="1.2" stroke-linejoin="round"/>
    </svg>`,

  'thunderstorm-hail': `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 25H44.9C43.9 19.9 39.4 16 34 16C29 16 24.7 19.4 23.4 24C22.8 23.8 22.1 23.7 21.4 23.7C16.9 23.7 13.2 27.4 13.2 31.9C13.2 36.4 16.9 40 21.4 40H46C50.1 40 53.5 36.6 53.5 32.5C53.5 28.4 50.1 25 46 25Z" fill="#64748B" stroke="#475569" stroke-width="2"/>
      <path d="M32 40L26 49H31L29 57L38 46H33L36 40H32Z" fill="#FBBF24" />
      <circle cx="20" cy="52" r="2.6" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.2"/>
      <circle cx="44" cy="52" r="2.6" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.2"/>
    </svg>`,

  unknown: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path d="M46 29H44.9C43.9 23.9 39.4 20 34 20C29 20 24.7 23.4 23.4 28C22.8 27.8 22.1 27.7 21.4 27.7C16.9 27.7 13.2 31.4 13.2 35.9C13.2 40.4 16.9 44 21.4 44H46C50.1 44 53.5 40.6 53.5 36.5C53.5 32.4 50.1 29 46 29Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
    </svg>`
});

/**
 * Returns a human-readable weather description and category for a WMO code.
 * Preserves numeric 0 (Clear sky) and provides a safe fallback for unknown codes.
 *
 * @param {number | null | undefined} weatherCode - Numeric WMO weather code
 * @param {boolean} isDay - Whether it is currently daytime at the location
 * @returns {{ label: string, category: string, iconKey: string }}
 */
export function getWeatherDescription(weatherCode, isDay = true) {
  if (typeof weatherCode !== 'number' || !Number.isFinite(weatherCode)) {
    return {
      label: 'Condition unavailable',
      category: 'unknown',
      iconKey: 'unknown'
    };
  }

  const entry = WMO_CODE_TABLE[weatherCode];
  if (!entry) {
    return {
      label: 'Variable conditions',
      category: 'unknown',
      iconKey: 'unknown'
    };
  }

  let iconKey = entry.icon;
  if (iconKey === 'clear' || iconKey === 'mainly-clear') {
    iconKey = isDay ? 'clear-day' : 'clear-night';
  } else if (iconKey === 'partly-cloudy') {
    iconKey = isDay ? 'partly-cloudy-day' : 'partly-cloudy-night';
  } else if (iconKey === 'rain-light') {
    iconKey = 'rain';
  }

  if (!SVG_TEMPLATES[iconKey]) {
    iconKey = 'unknown';
  }

  return {
    label: entry.label,
    category: entry.category,
    iconKey
  };
}

/**
 * Safely creates a DOM SVG element node for a given WMO weather code and day/night flag.
 * Uses DOMParser on static trusted SVG strings so no untrusted HTML is ever parsed.
 *
 * @param {number | null | undefined} weatherCode
 * @param {boolean} isDay
 * @param {string} className
 * @returns {SVGElement}
 */
export function createWeatherIconElement(weatherCode, isDay = true, className = 'weather-svg') {
  const { iconKey } = getWeatherDescription(weatherCode, isDay);
  const template = SVG_TEMPLATES[iconKey] || SVG_TEMPLATES.unknown;

  const wrapper = document.createElement('span');
  wrapper.className = className;
  wrapper.setAttribute('aria-hidden', 'true');
  // Safe: template comes exclusively from frozen static SVG_TEMPLATES constants.
  wrapper.innerHTML = template.trim();
  return wrapper;
}

/**
 * Converts wind direction in degrees (0–360) into a 16-point compass label.
 * Returns null if the input is missing or invalid (preserving 0° as "N").
 *
 * @param {number | null | undefined} degrees
 * @returns {string | null}
 */
export function formatWindDirection(degrees) {
  if (typeof degrees !== 'number' || !Number.isFinite(degrees)) {
    return null;
  }
  const directions = [
    'N', 'NNE', 'NE', 'ENE',
    'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW',
    'W', 'WNW', 'NW', 'NNW'
  ];
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return `${directions[index]} (${Math.round(normalized)}°)`;
}
