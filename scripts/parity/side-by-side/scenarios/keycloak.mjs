// Signing in with Keycloak. Playwright answers in place of the server, with the pages and tokens that keycloak-js reads.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept() {}

const silent = '<script>parent.postMessage(location.href, location.origin)</script>';
const cookies = '<script>parent.postMessage("supported", "*")</script>';
const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const go = (url) => ({
  contentType: 'text/html',
  body: `<script>location.replace(${JSON.stringify(url)})</script>`,
});

/** A stand-in for the server: who is signed in, how long a token lasts, and what fails. */
async function server(page, option = {}) {
  const state = { signedIn: false, seconds: 300, broken: false, calls: [], ...option };
  const origin = new URL(page.url()).origin;
  let count = 0;
  let nonce;
  const token = (type, seconds) => {
    const now = Math.floor(Date.now() / 1000);
    const claims = { typ: type, iat: now, exp: now + seconds, nonce, sub: 'u1', sid: 's1', azp: 'portal' };
    return [base64({ alg: 'none' }), base64({ ...claims, count }), 'x'].join('.');
  };
  await page.route('https://sso.test/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const name = url.pathname.replace('/realms/shop/protocol/openid-connect', '');
    if (name.startsWith('/3p-cookies')) return route.fulfill({ contentType: 'text/html', body: cookies });
    if (name === '/auth') {
      const query = url.searchParams;
      const quiet = query.get('prompt') === 'none';
      state.calls.push(
        [
          quiet ? 'who is it' : 'sign in',
          ...['client_id', 'response_mode', 'response_type', 'scope', 'code_challenge_method'].map((key) =>
            query.get(key),
          ),
          query
            .get('redirect_uri')
            .replace(origin, '')
            .replace(/[?#].*/, ''),
        ].join(' | '),
      );
      nonce = query.get('nonce');
      // The page would leave. What it asked for is enough.
      if (!quiet) return route.fulfill({ status: 204, body: '' });
      const answer = new URLSearchParams({ state: query.get('state') });
      if (state.signedIn)
        for (const [key, value] of [
          ['session_state', 's1'],
          ['code', 'c1'],
        ])
          answer.set(key, value);
      else answer.set('error', 'login_required');
      return route.fulfill(go(query.get('redirect_uri') + '#' + answer));
    }
    if (name === '/logout') {
      const query = url.searchParams;
      state.calls.push(
        [
          'sign out',
          query.get('client_id'),
          query.get('post_logout_redirect_uri') === origin,
          !!query.get('id_token_hint'),
        ].join(' | '),
      );
      return route.fulfill({ status: 204, body: '' });
    }
    if (name === '/token') {
      const form = new URLSearchParams(request.postData());
      state.calls.push('token ' + form.get('grant_type'));
      const headers = {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
      };
      if (state.broken) return route.fulfill({ status: 500, headers, body: '{}' });
      count++;
      return route.fulfill({
        headers,
        json: {
          access_token: token('Bearer', state.seconds),
          refresh_token: token('Refresh', 3600),
          id_token: token('ID', state.seconds),
          expires_in: state.seconds,
          token_type: 'Bearer',
        },
      });
    }
    return route.abort();
  });
  await page.route('**/*-renew.html', (route) => route.fulfill({ contentType: 'text/html', body: silent }));
  await page.route('**/*error*.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Error</h1>' }),
  );
  // The addresses of the application tell which token came with a request.
  for (const path of ['**/api/**', 'https://other.test/**'])
    await page.route(path, (route) => {
      const sent = route.request().headers()['authorization'];
      const claims = sent && JSON.parse(Buffer.from(sent.split('.')[1], 'base64url').toString());
      return route.fulfill({
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        json: { token: claims ? `${sent.split(' ')[0]} ${claims.typ} ${claims.count}` : null },
      });
    });
  return state;
}
const REALM = { url: 'https://sso.test', realm: 'shop', clientId: 'portal', secureRoutes: ['/api/v1'] };
const start = (page, realm = {}) =>
  page.evaluate(
    async (realm) => {
      window.signIn = window.sd.signIn();
      return window.signIn.service.init(realm);
    },
    { ...REALM, ...realm },
  );
const facts = (page) =>
  page.evaluate(() => {
    const { service } = window.signIn;
    return {
      signedIn: service.getIsAuthenticated() ?? false,
      token: !!service.getToken(),
      user: service.keycloak?.tokenParsed?.sub ?? null,
    };
  });
const ask = (page, url) => page.evaluate((url) => window.signIn.get(url), url);
/** All that ask the server in the background is over. */
const quiet = (page) => page.waitForTimeout(300);

export const scenarios = {
  async nobody({ page, step }) {
    const state = await server(page);
    await step('starts', await start(page));
    await step('facts', await facts(page));
    await step('asked', state.calls);
    await step('request', await ask(page, '/api/v1/orders'));
  },
  async somebody({ page, step }) {
    const state = await server(page, { signedIn: true });
    await step('starts', await start(page));
    await step('facts', await facts(page));
    await step('asked', state.calls);
    for (const url of [
      '/api/v1/orders',
      '/api/v1',
      '/api/v1beta/orders',
      '/api/public',
      'https://other.test/api/v1/x',
    ])
      await step(url, await ask(page, url));
    await step('asked for nothing else', state.calls.length);
  },
  /** A token that ends within half a minute is renewed before a request. */
  async renewed({ page, step }) {
    const state = await server(page, { signedIn: true, seconds: 20 });
    await start(page);
    state.seconds = 300;
    await step('first', await ask(page, '/api/v1/orders'));
    await step('second', await ask(page, '/api/v1/orders'));
    await step('asked', state.calls);
  },
  /** Without a request the token is renewed at its end. */
  async ended({ page, step }) {
    const state = await server(page, { signedIn: true, seconds: 2 });
    await start(page);
    state.seconds = 300;
    await page.waitForTimeout(2800);
    await step('asked', state.calls);
    await step('request', await ask(page, '/api/v1/orders'));
  },
  async notRenewed({ page, step }) {
    const state = await server(page, { signedIn: true, seconds: 2 });
    await start(page);
    state.broken = true;
    await page.waitForTimeout(2800);
    await step('asked', state.calls);
  },
  async commands({ page, step }) {
    const state = await server(page, { signedIn: true });
    await start(page);
    state.calls.length = 0;
    await page.evaluate(() => void window.signIn.service.login());
    await quiet(page);
    await page.evaluate(() => void window.signIn.service.logout());
    await quiet(page);
    await step('asked', state.calls);
  },
  async ownPages({ page, step }) {
    const state = await server(page);
    await step('starts', await start(page, { silentRenewUrl: '/assets/my-renew.html', secureRoutes: [] }));
    await step('asked', state.calls);
  },
  /** The error page opens when the server does not answer as it should. */
  async broken({ page, step }) {
    const state = await server(page, { signedIn: true, broken: true });
    await start(page, { authErrorUrl: 'my-error' }).catch(() => {});
    await page.waitForURL('**/my-error.html');
    await step('address', new URL(page.url()).pathname);
    await step('asked', state.calls);
  },
  async missing({ page, step }) {
    await server(page);
    for (const realm of [
      { url: '' },
      { realm: ' ', clientId: undefined },
      { url: undefined, realm: '', clientId: '' },
    ])
      await step(
        JSON.stringify(realm),
        await start(page, realm).then(
          () => 'started',
          (error) =>
            /url|realm|clientId/.exec(error.message.split(':').slice(1).join(':')) &&
            error.message.match(/\b(url|realm|clientId)\b/g),
        ),
      );
  },
};
