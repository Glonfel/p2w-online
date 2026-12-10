// P2W Online server: serves the game from public/ and runs the shared world over a
// WebSocket at /ws. No dependencies: `node server.js` and open http://localhost:8080
// Env: PORT (default 8080), DATA_FILE (default ./data.json: names, ranking, the whale).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { World } = require('./public/world.js');

const PORT = +process.env.PORT || +process.argv[2] || 8080;
const PUB = path.join(__dirname, 'public');
const DATA = process.env.DATA_FILE || path.join(__dirname, 'data.json');
// Limits for a public server. A meme should not fall over because one person ran a script.
const MAX_CONN = 200, MAX_PER_IP = 6, JOINS_PER_MIN = 20;   // sockets total, per IP, new sockets per IP per minute
const MSG_RATE = 30, MSG_BURST = 60;                        // messages per second per socket (client sends ~12)
const MAX_BACKLOG = 1 << 20;                                // bytes queued to a client that stopped reading
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8' };

let data = {};
try { data = JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch { /* first run */ }
const world = new World({ data });
const save = () => { try { fs.writeFileSync(DATA, JSON.stringify(world.dump())); } catch (e) { console.error('save failed:', e.message); } };

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (url === '/') url = '/index.html';
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  const file = path.normalize(path.join(PUB, url));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('404'); }
    // Code changes often and must stay in step with the server; sprites, fonts and sounds don't.
    const cache = url.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache';
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
});

// Minimal WebSocket (RFC 6455): text frames, ping/pong, close. Enough for a meme MMO.
function frame(op, payload) {
  const n = payload.length;
  let head;
  if (n < 126) head = Buffer.from([0x80 | op, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, payload]);
}
// Behind Render (Cloudflare in front) the socket address is the proxy, so read the forwarded client address.
const clientIp = req => String(req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '?').trim();
const perIp = new Map();   // ip -> { open, joins: [timestamps] }
let openSockets = 0;

server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  if (!req.url.startsWith('/ws') || !key || String(req.headers.upgrade).toLowerCase() !== 'websocket') return sock.destroy();
  const ip = clientIp(req), now = Date.now();
  const rec = perIp.get(ip) || { open: 0, joins: [] };
  rec.joins = rec.joins.filter(t => now - t < 60000);
  const refuse = openSockets >= MAX_CONN ? 'O servidor está lotado. Tente de novo daqui a pouco.'
    : rec.open >= MAX_PER_IP ? 'Muitas abas abertas desta internet. Feche alguma e recarregue.'
    : rec.joins.length >= JOINS_PER_MIN ? 'Muitas conexões seguidas. Espere um minuto e recarregue.' : '';
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true);
  if (refuse) {   // say why over the socket, so the page shows it instead of falling back to offline mode
    sock.end(frame(0x1, Buffer.from(JSON.stringify({ t: 'full', msg: refuse }))));
    return void setTimeout(() => sock.destroy(), 1000);
  }
  rec.open++; rec.joins.push(now); perIp.set(ip, rec); openSockets++;
  let buf = Buffer.alloc(0), open = true, tokens = MSG_BURST, refill = Date.now();
  const send = obj => {
    if (!open || sock.destroyed) return;
    if (sock.writableLength > MAX_BACKLOG) return close();   // client stopped reading
    sock.write(frame(0x1, Buffer.from(JSON.stringify(obj))));
  };
  const close = () => {
    if (!open) return; open = false; openSockets--;
    if (--rec.open <= 0 && !rec.joins.length) perIp.delete(ip);
    world.drop(session); sock.destroy();
  };
  const session = world.connect(send, close);
  sock.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 16384) return close();
      const maskAt = off; if (masked) off += 4;
      if (buf.length < off + len) return;
      let p = Buffer.from(buf.subarray(off, off + len));
      if (masked) for (let i = 0; i < p.length; i++) p[i] ^= buf[maskAt + (i & 3)];
      buf = buf.subarray(off + len);
      if (op === 0x8) return close();
      if (op === 0x9) { sock.write(frame(0xA, p)); continue; }
      if (op !== 0x1) continue;
      const t = Date.now(); tokens = Math.min(MSG_BURST, tokens + (t - refill) / 1000 * MSG_RATE); refill = t;
      if (--tokens < 0) { if (tokens < -MSG_BURST) return close(); continue; }   // over the rate: drop, and cut a flood
      let msg; try { msg = JSON.parse(p.toString('utf8')); } catch { continue; }
      if (msg && typeof msg === 'object') try { world.recv(session, msg); } catch (e) { console.error(e); }
    }
  });
  sock.on('close', close); sock.on('error', close);
});

setInterval(() => { try { world.tick(0.1); } catch (e) { console.error(e); } }, 100);
setInterval(save, 30000);
// Forget IPs whose join window has passed and that hold no socket.
setInterval(() => { const now = Date.now(); for (const [ip, r] of perIp) { r.joins = r.joins.filter(t => now - t < 60000); if (r.open <= 0 && !r.joins.length) perIp.delete(ip); } }, 60000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { save(); process.exit(0); });
server.listen(PORT, () => console.log(`P2W Online em http://localhost:${PORT}`));
