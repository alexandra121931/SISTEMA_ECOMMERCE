const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const https = require('https');

const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
  }
  if (!fs.existsSync(EVENTS_FILE)) {
    fs.writeFileSync(EVENTS_FILE, JSON.stringify([]), 'utf-8');
  }
}

ensureDataFile();

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function serveStatic(res, pathname) {
  let safe = (pathname || '/').replace(/^\/+/, '');
  if (safe === '' ) safe = 'index.html';
  if (!path.extname(safe)) safe = safe + '.html';
  safe = safe.replace(/\.\./g, '');
  const filePath = path.join(PUBLIC_DIR, safe);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname || '/';

  if (req.method === 'POST' && pathname === '/api/events') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const event = JSON.parse(body || '{}');
        if (!event.type) {
          return sendJson(res, 400, { error: 'Evento inválido' });
        }
        const now = new Date().toISOString();
        const enriched = { ...event, ts: now };
        const raw = fs.readFileSync(EVENTS_FILE, 'utf-8');
        const events = JSON.parse(raw || '[]');
        events.push(enriched);
        fs.writeFileSync(EVENTS_FILE, JSON.stringify(events, null, 2), 'utf-8');
        sendJson(res, 200, { ok: true });
      } catch (e) {
        sendJson(res, 500, { error: 'Error al guardar evento' });
      }
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/metrics') {
    try {
      const raw = fs.readFileSync(EVENTS_FILE, 'utf-8');
      const events = JSON.parse(raw || '[]');
      const counts = events.reduce((acc, ev) => {
        acc[ev.type] = (acc[ev.type] || 0) + 1;
        return acc;
      }, {});
      const checkoutStart = counts['checkout_start'] || 0;
      const checkoutComplete = counts['checkout_complete'] || 0;
      const abandonment = Math.max(checkoutStart - checkoutComplete, 0);
      const conversionRate = checkoutStart > 0 ? (checkoutComplete / checkoutStart) : 0;
      sendJson(res, 200, { counts, abandonment, conversionRate });
    } catch (e) {
      sendJson(res, 500, { error: 'Error al leer métricas' });
    }
    return;
  }

  if (req.method === 'GET' && pathname === '/proxy') {
    const target = parsed.query && parsed.query.url;
    if (!target) {
      return sendJson(res, 400, { error: 'Falta parámetro url' });
    }
    try {
      https.get(target, r => {
        const status = r.statusCode || 500;
        if (status >= 400) {
          res.writeHead(status);
          r.resume();
          res.end();
          return;
        }
        const ct = r.headers['content-type'] || 'image/jpeg';
        res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'public, max-age=600' });
        r.pipe(res);
      }).on('error', () => {
        res.writeHead(502);
        res.end('Bad Gateway');
      });
    } catch {
      res.writeHead(500);
      res.end('Error proxy');
    }
    return;
  }

  if (req.method === 'GET' && pathname === '/api/bot/token') {
    const secret = process.env.DIRECT_LINE_SECRET;
    if (!secret) {
      return sendJson(res, 501, { error: 'No configurado' });
    }
    try {
      const payload = JSON.stringify({});
      const options = {
        hostname: 'directline.botframework.com',
        path: '/v3/directline/tokens/generate',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        }
      };
      const sreq = https.request(options, sr => {
        let buf = '';
        sr.on('data', c => { buf += c; });
        sr.on('end', () => {
          try {
            const j = JSON.parse(buf || '{}');
            if (j.token) {
              return sendJson(res, 200, { token: j.token });
            }
            return sendJson(res, 500, { error: 'Token inválido' });
          } catch (e) {
            return sendJson(res, 500, { error: 'Error al parsear token' });
          }
        });
      });
      sreq.on('error', () => sendJson(res, 502, { error: 'Error al generar token' }));
      sreq.write(payload);
      sreq.end();
    } catch (e) {
      return sendJson(res, 500, { error: 'Error interno' });
    }
    return;
  }

  serveStatic(res, pathname);
});

server.listen(PORT, () => {
  console.log(`Servidor iniciado en http://localhost:${PORT}`);
});