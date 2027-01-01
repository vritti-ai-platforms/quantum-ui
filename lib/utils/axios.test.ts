import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import Axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { axios, clearToken, getToken, scheduleTokenRefresh, setToken } from './axios';

const MINUTE = 60_000;

// What was asked of the server, and the token it was asked with
let sent: string[] = [];
let refreshAnswer: () => Promise<number>;

const serve = async (config: InternalAxiosRequestConfig) => {
  sent.push(`${config.url} ${String(config.headers.Authorization ?? '').replace('Bearer ', '')}`.trim());
  const answer = (status: number, data: object) => ({ data, status, statusText: '', headers: {}, config });
  if (config.url?.includes('csrf')) return answer(200, { csrfToken: 'csrf' });
  if (config.url?.includes('access-token')) return answer(200, { accessToken: 'recovered', expiresIn: 900 });
  if (config.url?.includes('refresh')) {
    const status = await refreshAnswer();
    if (status !== 200) throw new AxiosError('', '', config, undefined, answer(status, {}));
    return answer(200, { accessToken: 'refreshed', expiresIn: 900 });
  }
  return answer(200, {});
};

const asked = (path: string) => sent.filter((request) => request.includes(path));

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  sent = [];
  refreshAnswer = async () => 200;
  Axios.defaults.adapter = serve;
  axios.defaults.adapter = serve;
  setToken('first');
  scheduleTokenRefresh(900);
});

afterEach(() => {
  clearToken();
  mock.timers.reset();
});

// Lets what the timers started finish
const settled = () => new Promise((resolve) => setImmediate(resolve));

describe('the access token', () => {
  it('is used while it is good', async () => {
    await axios.get('/units');

    assert.deepEqual(sent, ['/units first']);
  });

  it('is replaced before use when it ran out while the computer slept, once however many ask', async () => {
    scheduleTokenRefresh(-60);
    await Promise.all([axios.get('/units'), axios.get('/measures')]);

    assert.equal(asked('access-token').length, 1);
    assert.deepEqual([...asked('/units'), ...asked('/measures')], ['/units recovered', '/measures recovered']);
  });

  it('is refreshed on time', async () => {
    mock.timers.tick(12 * MINUTE);
    await settled();

    assert.equal(asked('refresh').length, 1);
    assert.equal(getToken(), 'refreshed');
  });

  it('comes from the cookie again after a refresh that failed', async () => {
    refreshAnswer = async () => 401;
    mock.timers.tick(12 * MINUTE);
    await settled();
    await axios.get('/units');

    assert.deepEqual(asked('/units'), ['/units recovered']);
  });
});

it('is one token for every copy of this file on the page', async () => {
  // A query makes Node load the file again, as a micro-frontend brings its own copy
  const anotherCopy = './axios.ts?copy';
  const copy = (await import(anotherCopy)) as typeof import('./axios');
  copy.axios.defaults.adapter = serve;

  assert.notEqual(copy.axios, axios);
  await copy.axios.get('/units');
  assert.deepEqual(sent, ['/units first']);

  copy.scheduleTokenRefresh(900);
  mock.timers.tick(12 * MINUTE);
  await settled();
  assert.equal(asked('refresh').length, 1);
  assert.equal(getToken(), 'refreshed');
});
