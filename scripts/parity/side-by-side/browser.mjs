// Serve both pages and open them in one browser.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';
import { work } from './build.mjs';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** Headers that a library or a scenario sets. The others differ between two requests of one browser. */
const chosen = (name) => /^(content-type|accept|authorization|cache-control|pragma)$|^x-/.test(name);

/**
 * `/api/<scenario>?status=&times=&ms=&body=&type=`: answer with `status` for the first `times` requests and
 * with 200 after that. Without `body` the answer tells what arrived. `/log/<scenario>` lists the requests.
 */
function backend(request, response, log) {
  const url = new URL(request.url, 'http://localhost');
  const [, kind, name] = url.pathname.split('/');
  const entries = log.get(name) ?? log.set(name, []).get(name);
  const json = (value) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(value));
  };
  if (kind === 'log') return json(entries);
  const chunks = [];
  request.on('data', (chunk) => chunks.push(chunk));
  request.on('end', () => {
    const headers = Object.fromEntries(
      Object.entries(request.headers)
        .filter(([key]) => chosen(key))
        .map(([key, value]) => [key, value.replace(/boundary=.*/, 'boundary=')]),
    );
    const body = Buffer.concat(chunks)
      .toString('utf8')
      .replace(/----[-\w]+/g, '--boundary');
    const entry = { method: request.method, url: request.url, headers, body };
    entries.push(entry);
    const { status, times = '99', ms = '0', body: answer, type } = Object.fromEntries(url.searchParams);
    request.socket.once('close', () => (entry.closed ??= !response.writableEnded));
    setTimeout(() => {
      if (response.destroyed) return;
      response.statusCode = status && entries.length <= Number(times) ? Number(status) : 200;
      if (answer === undefined) return json({ n: entries.length, ...entry });
      response.setHeader('content-type', type ?? 'application/json');
      response.end(response.statusCode === 204 ? undefined : answer);
    }, Number(ms));
  });
}

async function serve(folder) {
  const log = new Map();
  const server = createServer((request, response) => {
    // The browser itself repeats a 408 on a connection that it has used before, for a file or for the log.
    response.shouldKeepAlive = false;
    if (/^\/(api|log)\//.test(request.url)) return backend(request, response, log);
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    const file = join(folder, path === '/' || path === '\\' ? 'index.html' : path);
    if (!file.startsWith(folder) || !existsSync(file) || !statSync(file).isFile())
      return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => (server.closeAllConnections(), server.close()),
  };
}

/** Open the Angular and the React page. `pair.each(run)` runs the same steps on both. */
export async function openPair(options = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const sites = { angular: await serve(join(work, 'dist/parity')), react: await serve(join(work, 'react')) };
  return {
    async open({ query = '', context = {}, setup, before } = {}) {
      const pages = {};
      for (const [name, site] of Object.entries(sites)) {
        const ctx = await browser.newContext({
          viewport: { width: 1280, height: 800 },
          reducedMotion: 'reduce',
          ...options.context,
          ...context,
        });
        const page = await ctx.newPage();
        if (setup) await page.addInitScript(setup);
        page.problems = [];
        page.on('pageerror', (error) => page.problems.push('error: ' + error.message));
        page.on('console', (m) => m.type() === 'error' && page.problems.push('console: ' + m.text()));
        await before?.(page, name);
        await page.goto(site.url + (query && '?' + query));
        await page
          .locator('html[data-ready=true]')
          .waitFor({ state: 'attached', timeout: 20_000 })
          .catch(() => {
            throw new Error(`The ${name} page did not start:\n${page.problems.join('\n')}`);
          });
        pages[name] = page;
      }
      return {
        ...pages,
        /** Both at once, or one by one for what the two pages share, such as the clipboard. */
        each: async (run, apart) => {
          const first = run(pages.angular);
          if (apart) await first;
          const [angular, react] = await Promise.all([first, run(pages.react)]);
          return { angular, react };
        },
        close: () => Promise.all(Object.values(pages).map((page) => page.context().close())),
      };
    },
    async close() {
      await browser.close();
      for (const site of Object.values(sites)) site.close();
    },
  };
}
