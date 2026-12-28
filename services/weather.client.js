import { apiCacheRepository } from '../models/api-cache.repository.js';
import {
  BadGatewayError,
  GatewayTimeoutError,
  NotFoundError,
  ValidationError,
} from './errors.js';

const DEFAULT_GEO_BASE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const DEFAULT_FORECAST_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes minimum per R8.6

const CITY_PATTERN = /^[\p{L}\s\-'.]{2,80}$/u;

/**
 * In-memory cache: Map<normalizedKey, { data: object, cachedAt: number }>
 * Checked first for instant response; falls back to PostgreSQL `api_cache` table (bonus).
 */
const memoryCache = new Map();

function getConfig() {
  return {
    geoBaseUrl: process.env.WEATHER_GEO_BASE_URL || DEFAULT_GEO_BASE_URL,
    forecastBaseUrl: process.env.WEATHER_FORECAST_BASE_URL || DEFAULT_FORECAST_BASE_URL,
    timeoutMs: Number(process.env.EXTERNAL_API_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS,
    cacheTtlMs: Number(process.env.EXTERNAL_API_CACHE_TTL_MS) || DEFAULT_CACHE_TTL_MS,
  };
}

function validateCity(rawCity) {
  const city = typeof rawCity === 'string' ? rawCity.trim() : '';
  if (!city) {
    throw new ValidationError('Query parameter "city" is required.', {
      city: 'Provide a city name (for example ?city=Astana).',
    });
  }
  if (!CITY_PATTERN.test(city)) {
    throw new ValidationError('Invalid city name.', {
      city: 'City name must be 2–80 letters, spaces, hyphens, or apostrophes.',
    });
  }
  return city;
}

/**
 * Computes human-readable coworking commute advice on the server.
 */
function computeComfortAdvice(tempC, windKmh) {
  if (tempC <= -10) return 'Very cold outside — warm up with coffee in the lounge.';
  if (tempC <= 5) return 'Chilly weather — bring a warm coat for your commute.';
  if (windKmh >= 35) return 'Windy conditions — allow extra commute time.';
  if (tempC >= 30) return 'Hot day — enjoy the air-conditioned meeting rooms.';
  return 'Pleasant weather to commute to the coworking space.';
}

/**
 * Performs a safe server-side fetch with timeout, status check, and error mapping.
 */
async function fetchJsonWithTimeout(url, timeoutMs, fetchImpl = fetch) {
  let response;
  try {
    response = await fetchImpl(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new GatewayTimeoutError('External weather service timed out.');
    }
    throw new BadGatewayError('Failed to reach external weather service.');
  }

  if (!response.ok) {
    throw new BadGatewayError(
      `External weather service responded with status ${response.status}.`
    );
  }

  try {
    return await response.json();
  } catch {
    throw new BadGatewayError('External weather service returned invalid JSON.');
  }
}

/**
 * Factory for the Open-Meteo weather client (R8).
 * Injecting fetchImpl/cacheRepo allows deterministic unit tests without network calls.
 */
export function createWeatherClient({
  fetchImpl = fetch,
  cacheRepo = apiCacheRepository,
  usePersistentCache = true,
} = {}) {
  return {
    clearMemoryCache() {
      memoryCache.clear();
    },

    async getWeatherByCity(rawCity) {
      const city = validateCity(rawCity);
      const { geoBaseUrl, forecastBaseUrl, timeoutMs, cacheTtlMs } = getConfig();
      const cacheKey = `weather:${city.toLowerCase()}`;

      // 1. Check in-memory Map cache (R8.6)
      const memHit = memoryCache.get(cacheKey);
      if (memHit && Date.now() - memHit.cachedAt <= cacheTtlMs) {
        return { ...memHit.data, cached: true, cacheSource: 'memory' };
      }

      // 2. Check PostgreSQL persistent api_cache table (Bonus +0.5)
      if (usePersistentCache && cacheRepo) {
        try {
          const dbHit = await cacheRepo.get(cacheKey, cacheTtlMs);
          if (dbHit) {
            memoryCache.set(cacheKey, { data: dbHit.payload, cachedAt: new Date(dbHit.fetchedAt).getTime() });
            return { ...dbHit.payload, cached: true, cacheSource: 'postgres' };
          }
        } catch {
          // Graceful fallback if cache table is unavailable during startup
        }
      }

      // 3. Step A: geocode city name to coordinates
      const geoUrl = new URL(geoBaseUrl);
      geoUrl.searchParams.set('name', city);
      geoUrl.searchParams.set('count', '1');
      geoUrl.searchParams.set('language', 'en');
      geoUrl.searchParams.set('format', 'json');

      const geoData = await fetchJsonWithTimeout(geoUrl.toString(), timeoutMs, fetchImpl);
      const place = Array.isArray(geoData?.results) ? geoData.results[0] : null;
      if (!place || typeof place.latitude !== 'number' || typeof place.longitude !== 'number') {
        throw new NotFoundError(`City "${city}" was not found by the weather service.`);
      }

      // 4. Step B: fetch current weather for coordinates
      const forecastUrl = new URL(forecastBaseUrl);
      forecastUrl.searchParams.set('latitude', String(place.latitude));
      forecastUrl.searchParams.set('longitude', String(place.longitude));
      forecastUrl.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code'
      );

      const forecastData = await fetchJsonWithTimeout(
        forecastUrl.toString(),
        timeoutMs,
        fetchImpl
      );
      const current = forecastData?.current;
      if (!current || typeof current.temperature_2m !== 'number') {
        throw new BadGatewayError('External weather service returned incomplete weather data.');
      }

      // 5. Return <= 10 cleaned fields including server-computed values
      const temperatureC = Math.round(current.temperature_2m * 10) / 10;
      const temperatureF = Math.round(((temperatureC * 9) / 5 + 32) * 10) / 10;
      const windSpeedKmh = Math.round((Number(current.wind_speed_10m) || 0) * 10) / 10;
      const humidityPercent = Math.round(Number(current.relative_humidity_2m) || 0);

      const cleaned = {
        city: place.name || city,
        country: place.country || '',
        temperatureC,
        temperatureF, // computed on server
        windSpeedKmh,
        humidityPercent,
        weatherCode: Number(current.weather_code ?? 0),
        comfortAdvice: computeComfortAdvice(temperatureC, windSpeedKmh), // computed on server
        fetchedAt: new Date().toISOString(),
        cached: false,
      };

      // 6. Store in memory Map + PostgreSQL api_cache
      memoryCache.set(cacheKey, { data: cleaned, cachedAt: Date.now() });
      if (usePersistentCache && cacheRepo) {
        try {
          await cacheRepo.set(cacheKey, cleaned);
        } catch {
          // Do not fail the API response if cache persistence fails
        }
      }

      return cleaned;
    },
  };
}

export const weatherClient = createWeatherClient();
