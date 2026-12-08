/* Vercel serverless function: POST /api/chat
 *
 * Proxies AI completion requests server-to-server so the browser never hits
 * CORS. The caller's API key travels in the Authorization header per-request;
 * nothing is stored here.
 *
 * Deploy: create api/chat.js in your Vercel project, then the frontend calls
 * https://<your-vercel-url>/api/chat
 */

export default async function handler(req, res) {
  /* CORS — the frontend lives on a different origin (GitHub Pages, localhost,
     or a custom domain). */
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: { message: 'Use POST.' } });
    return;
  }

  /* ---------- read body ---------- */

  let payload;
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  } catch (e) {
    res.status(400).json({ error: { message: 'Request body must be JSON.' } });
    return;
  }

  const { base, model, messages, temperature } = payload;

  if (!base || !model || !Array.isArray(messages)) {
    res.status(400).json({ error: { message: 'base, model and messages are required.' } });
    return;
  }

  /* ---------- validate target ---------- */

  let target;
  try {
    target = new URL(base.replace(/\/+$/, '') + '/chat/completions');
  } catch (e) {
    res.status(400).json({ error: { message: 'base is not a valid URL.' } });
    return;
  }

  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    res.status(400).json({ error: { message: 'base must be an http(s) URL.' } });
    return;
  }

  /* ---------- forward ---------- */

  const headers = { 'Content-Type': 'application/json' };
  if (req.headers.authorization) {
    headers.Authorization = req.headers.authorization;
  }

  const body = JSON.stringify({
    model,
    temperature: typeof temperature === 'number' ? temperature : 0.4,
    messages,
  });

  try {
    const upstream = await fetch(target.toString(), {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(60000),
    });

    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    res.status(upstream.status).setHeader('Content-Type', contentType);
    res.send(text);
    return;
  } catch (err) {
    res.status(502).json({
      error: { message: 'Could not reach the provider: ' + (err && err.message ? err.message : String(err)) },
    });
    return;
  }
}
