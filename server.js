/* Static server + a tiny AI proxy.
 *
 *   node server.js          # serves the site on http://localhost:8080
 *
 * The /api/chat endpoint exists because a static page cannot call most AI
 * providers directly: their endpoints send no CORS headers, so the browser
 * refuses the response (NVIDIA NIM, for one). A request to this server is
 * same-origin, and this server talks to the provider server-to-server, where
 * CORS does not apply.
 *
 * There are no dependencies and no secrets here: the API key is still typed
 * by the user in the browser and forwarded per-request. If this file is ever
 * deployed publicly, do NOT add a key to it — the proxy would spend it for
 * anyone who finds the endpoint.
 */
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = path.resolve(__dirname);
const PORT = process.env.PORT || 8080;
const MAX_BODY = 1024 * 1024; /* 1 MB is far more than a job description needs */
const UPSTREAM_TIMEOUT = 60000;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

/* ---------- /api/chat: forward one completion request ---------- */

function readBody(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    let overflow = false;

    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY) {
        overflow = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      if (overflow) reject(Object.assign(new Error('Request body too large'), { status: 413 }));
      else resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function forwardChat(req, res) {
  readBody(req)
    .then(function (raw) {
      let payload;
      try {
        payload = JSON.parse(raw || '{}');
      } catch (e) {
        throw Object.assign(new Error('Request body must be JSON.'), { status: 400 });
      }

      const base = typeof payload.base === 'string' ? payload.base.trim() : '';
      const model = typeof payload.model === 'string' ? payload.model.trim() : '';
      const messages = Array.isArray(payload.messages) ? payload.messages : null;

      if (!base || !model || !messages) {
        throw Object.assign(new Error('base, model and messages are required.'), { status: 400 });
      }

      let target;
      try {
        target = new URL(base.replace(/\/+$/, '') + '/chat/completions');
      } catch (e) {
        throw Object.assign(new Error('base is not a valid URL.'), { status: 400 });
      }

      /* The only hard rule: http(s) and nothing else (no file:, no ftp:). */
      if (target.protocol !== 'http:' && target.protocol !== 'https:') {
        throw Object.assign(new Error('base must be an http(s) URL.'), { status: 400 });
      }

      const body = JSON.stringify({
        model: model,
        temperature: typeof payload.temperature === 'number' ? payload.temperature : 0.4,
        messages: messages
      });

      /* Key comes from the caller's Authorization header, so it never has to
         live in this process's environment. */
      const headers = {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      };
      if (req.headers.authorization) headers.Authorization = req.headers.authorization;

      const client = target.protocol === 'https:' ? https : http;

      return new Promise(function (resolve, reject) {
        const upstream = client.request(target, {
          method: 'POST',
          headers: headers
        }, function (up) {
          res.writeHead(up.statusCode || 502, {
            'Content-Type': up.headers['content-type'] || 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          });
          up.pipe(res);
          resolve();
        });

        upstream.setTimeout(UPSTREAM_TIMEOUT, function () {
          upstream.destroy(new Error('The provider did not respond within 60s'));
        });
        upstream.on('error', function (err) {
          reject(Object.assign(new Error('Could not reach the provider: ' + err.message),
            { status: 502 }));
        });

        upstream.write(body);
        upstream.end();
      });
    })
    .catch(function (err) {
      if (res.headersSent) { res.end(); return; }
      sendJSON(res, err.status || 500, { error: { message: err.message || 'Proxy failure' } });
    });
}

/* ---------- static files ---------- */

function serveStatic(req, res, urlPath) {
  const queryIndex = req.url.indexOf('?');
  const query = queryIndex === -1 ? '' : req.url.slice(queryIndex);

  /* A directory without a trailing slash would make the browser resolve
     resume.js one level too high, so redirect instead of serving in place. */
  if (!path.extname(urlPath) && !urlPath.endsWith('/')) {
    res.writeHead(301, { Location: urlPath + '/' + query });
    res.end();
    return;
  }

  if (urlPath.endsWith('/')) urlPath += 'index.html';

  const filePath = path.resolve(path.join(ROOT, urlPath));
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.readFile(filePath, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
}

/* ---------- routing ---------- */

http.createServer(function (req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  if (urlPath === '/api/chat') {
    if (req.method === 'POST') {
      forwardChat(req, res);
    } else {
      /* The page probes with OPTIONS to detect whether this backend exists. */
      res.writeHead(405, {
        'Content-Type': 'application/json; charset=utf-8',
        Allow: 'POST'
      });
      res.end(JSON.stringify({ error: { message: 'Use POST.' } }));
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('405 Method Not Allowed');
    return;
  }

  serveStatic(req, res, urlPath);
}).listen(PORT, function () {
  console.log('Serving ' + ROOT);
  console.log('http://localhost:' + PORT + '/');
  console.log('AI proxy: POST http://localhost:' + PORT + '/api/chat');
});
