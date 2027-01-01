// Run with node --test mobile-session.test.cjs from the workspace root.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

function harness(app) {
  const ts = require('./' + app + '/node_modules/typescript');
  const source = readFileSync(__dirname + '/' + app + '/src/services/session.ts', 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let access = 'old', refresh = 'current';
  const calls = [];
  const responses = [];
  const storageService = {
    isOnboarded: async () => true,
    getAccessToken: async () => access,
    getRefreshToken: async () => refresh,
    getPendingChallenge: async () => null,
    clearPendingChallenge: async () => {},
    saveTokens: async (a, r) => { access = a; refresh = r; },
    clearTokens: async () => { access = null; refresh = null; },
  };
  const modules = {
    '../config/env': { APP_TYPE: app.split('-')[0].toUpperCase(), appConfig: { apiBaseUrl: '/api/v1' } },
    './storageService': { storageService },
  };
  const session = {};
  new Function('exports', 'require', 'fetch', code)(session, name => modules[name], async (url, options) => {
    calls.push({ url, options });
    const response = await responses.shift();
    if (response instanceof Error) throw response;
    assert.ok(response, 'Unexpected request ' + url);
    return Response.json(response.body ?? {}, { status: response.status ?? 200 });
  });
  return { session, calls, responses, credentials: () => [access, refresh] };
}

const rotated = { body: { accessToken: 'next', refreshToken: 'rotated' } };
for (const app of ['driver-app', 'customer-app']) {
  test(app + ' retries a failed boot without rotating or clearing credentials', async () => {
    const { session, calls, responses, credentials } = harness(app);
    responses.push(new Error('Offline'), { status: 503 }, { body: { id: 'me' } });
    await assert.rejects(session.restoreSession());
    await assert.rejects(session.restoreSession());
    assert.deepEqual(credentials(), ['old', 'current']);
    const result = await session.restoreSession();
    assert.equal(result.session.user.id, 'me');
    assert.ok(calls.every(c => c.url.endsWith('/me')));
  });
  test(app + ' shares a single bootstrap and retries the profile once after expiry', async () => {
    const { session, calls, responses } = harness(app);
    responses.push({ status: 401 }, rotated, { body: { id: 'me' } });
    const restored = await Promise.all([session.restoreSession(), session.restoreSession()]);
    assert.equal(restored[0].session.accessToken, 'next');
    assert.equal(calls.length, 3);
    assert.equal(calls[2].options.headers.Authorization, 'Bearer next');
  });
  test(app + ' shares refresh across overlapping API calls', async () => {
    const { session, calls, responses, credentials } = harness(app);
    responses.push(rotated);
    await Promise.all(Array.from({ length: 8 }, () => session.renewSession()));
    assert.equal(calls.length, 1);
    assert.deepEqual(credentials(), ['next', 'rotated']);
  });
  test(app + ' clears rejected sessions without an infinite retry', async () => {
    const { session, calls, responses, credentials } = harness(app);
    responses.push({ status: 401 }, { status: 401 });
    const result = await session.restoreSession();
    assert.ok(result.message);
    assert.deepEqual(credentials(), [null, null]);
    assert.equal(calls.length, 2);
  });
  test(app + ' signing out during renewal leaves no stored tokens', async () => {
    const { session, responses, credentials } = harness(app);
    let finish;
    responses.push(new Promise(resolve => { finish = resolve; }));
    const refresh = session.renewSession();
    const logout = session.endSession();
    finish(rotated);
    await Promise.all([refresh, logout]);
    assert.deepEqual(credentials(), [null, null]);
  });
}

for (const app of ['driver-app', 'customer-app']) {
  test(app + ' retries each expired call once, never replays an invalid OTP', async () => {
    const { session, calls, responses } = harness(app);
    const ts = require('./' + app + '/node_modules/typescript');
    const { createRequire } = require('node:module');
    const load = createRequire(__dirname + '/' + app + '/package.json');
    const auth = { accessToken: 'old', user: { id: 'me' } };
    const attempts = [];
    const modules = {
      '@reduxjs/toolkit/query/react': {
        createApi: config => config,
        fetchBaseQuery: () => async args => {
          const token = auth.accessToken;
          attempts.push([args, token]);
          if (token === 'old' || args.startsWith('/auth/')) return { error: { status: 401 } };
          return { data: 'ok' };
        },
      },
      '../../config/env': { APP_TYPE: 'CUSTOMER', appConfig: { apiBaseUrl: '/api/v1' } },
      '../session': session,
      '../../store/slices/authSlice': { setAuthenticated: payload => payload, setUnauthenticated: () => ({ accessToken: null }) },
    };
    const code = ts.transpileModule(readFileSync(load.resolve('./src/services/api/baseApi.ts'), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    new Function('exports', 'require', code)(exports, name => modules[name]);
    const query = args => exports.baseApi.baseQuery(args, {
      signal: new AbortController().signal,
      getState: () => ({ auth }),
      dispatch: action => Object.assign(auth, action),
    }, {});
    responses.push(rotated);
    const results = await Promise.all([query('/rides/state'), query('/maps/route')]);
    assert.deepEqual(results, [{ data: 'ok' }, { data: 'ok' }]);
    assert.equal(calls.length, 1);
    assert.equal(attempts.length, 4);
    assert.equal((await query('/auth/verify-otp')).error.status, 401);
    assert.equal(calls.length, 1);
    assert.equal(attempts.length, 5);
  });
}
