import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  BadGatewayError,
  GatewayTimeoutError,
  NotFoundError,
  ValidationError,
} from '../services/errors.js';
import { createWeatherClient } from '../services/weather.client.js';

describe('weather.client (Open-Meteo integration)', () => {
  let client;
  let fetchCalls;

  beforeEach(() => {
    fetchCalls = 0;
    client = createWeatherClient({
      usePersistentCache: false,
      fetchImpl: async (url) => {
        fetchCalls += 1;
        if (url.includes('geocoding')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              results: [{ name: 'Astana', country: 'Kazakhstan', latitude: 51.16, longitude: 71.43 }],
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            current: {
              temperature_2m: 20.4,
              relative_humidity_2m: 48,
              wind_speed_10m: 12.6,
              weather_code: 1,
            },
          }),
        };
      },
    });
    client.clearMemoryCache();
  });

  it('rejects invalid city input with 400 ValidationError before calling fetch', async () => {
    await assert.rejects(() => client.getWeatherByCity('123!@#'), ValidationError);
    await assert.rejects(() => client.getWeatherByCity(''), ValidationError);
    assert.equal(fetchCalls, 0);
  });

  it('returns <= 10 cleaned fields with server-computed temperatureF and comfortAdvice', async () => {
    const result = await client.getWeatherByCity('Astana');
    assert.equal(result.city, 'Astana');
    assert.equal(result.country, 'Kazakhstan');
    assert.equal(result.temperatureC, 20.4);
    assert.equal(result.temperatureF, 68.7);
    assert.equal(result.windSpeedKmh, 12.6);
    assert.equal(result.humidityPercent, 48);
    assert.equal(result.cached, false);
    assert.ok(typeof result.comfortAdvice === 'string' && result.comfortAdvice.length > 0);
    assert.ok(Object.keys(result).length <= 10);
    assert.equal(fetchCalls, 2);
  });

  it('serves cached responses from memory without calling fetch again', async () => {
    const first = await client.getWeatherByCity('Astana');
    const second = await client.getWeatherByCity('astana');
    assert.equal(first.cached, false);
    assert.equal(second.cached, true);
    assert.equal(second.cacheSource, 'memory');
    assert.equal(fetchCalls, 2);
  });

  it('maps empty geocoding results to 404 NotFoundError', async () => {
    const notFoundClient = createWeatherClient({
      usePersistentCache: false,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ results: [] }),
      }),
    });
    notFoundClient.clearMemoryCache();
    await assert.rejects(() => notFoundClient.getWeatherByCity('Atlantis'), NotFoundError);
  });

  it('maps upstream 5xx response to 502 BadGatewayError', async () => {
    const badClient = createWeatherClient({
      usePersistentCache: false,
      fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    });
    badClient.clearMemoryCache();
    await assert.rejects(() => badClient.getWeatherByCity('Almaty'), BadGatewayError);
  });

  it('maps invalid JSON response to 502 BadGatewayError', async () => {
    const invalidJsonClient = createWeatherClient({
      usePersistentCache: false,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token');
        },
      }),
    });
    invalidJsonClient.clearMemoryCache();
    await assert.rejects(() => invalidJsonClient.getWeatherByCity('Almaty'), BadGatewayError);
  });

  it('maps timeout error to 504 GatewayTimeoutError', async () => {
    const timeoutClient = createWeatherClient({
      usePersistentCache: false,
      fetchImpl: async () => {
        const err = new Error('The operation was aborted due to timeout');
        err.name = 'TimeoutError';
        throw err;
      },
    });
    timeoutClient.clearMemoryCache();
    await assert.rejects(() => timeoutClient.getWeatherByCity('Shymkent'), GatewayTimeoutError);
  });
});
