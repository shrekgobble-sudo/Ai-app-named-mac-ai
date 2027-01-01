const http = require('http'), fs = require('fs'), crypto = require('crypto');
const { ADMIN_PASSWORD, NTFY_TOPIC, SITE_URL, PORT = 3000 } = process.env;
if (!ADMIN_PASSWORD) { console.error('Set ADMIN_PASSWORD first'); process.exit(1); }

let chats = Object.create(null);
try { Object.assign(chats, JSON.parse(fs.readFileSync('data.json'))); } catch {}
const save = () => fs.writeFile('data.json', JSON.stringify(chats), () => {});
const hits = new Map();
setInterval(() => hits.clear(), 60000);
const over = (k, max) => { hits.set(k, (hits.get(k) || 0) + 1); return hits.get(k) > max; };
const hash = s => crypto.createHash('sha256').update(String(s)).digest();

function notify() {
  if (!NTFY_TOPIC) return;
  const headers = { Title: 'New chat message' };
  if (SITE_URL) headers.Click = SITE_URL + '/admin';
  fetch('https://ntfy.sh/' + NTFY_TOPIC, { method: 'POST', body: 'Someone is waiting for your reply.', headers }).catch(() => {});
}

const page = admin => `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${admin ? 'Inbox' : 'MAC-CHAT'}</title>
<style>
:root{color-scheme:light dark}
*{box-sizing:border-box}
body{margin:0;height:100dvh;display:flex;flex-direction:column;font:16px/1.5 system-ui,sans-serif;background:Canvas;color:CanvasText}
header{padding:12px 16px;border-bottom:1px solid #8884;font-weight:600;display:flex;justify-content:space-between;align-items:center}
#list{display:flex;gap:8px;overflow-x:auto;padding:8px;flex:none}
#log{flex:1;overflow-y:auto;padding:16px;width:100%;max-width:720px;margin:auto}
.m{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 12px;padding:10px 14px;border-radius:18px;width:fit-content;max-width:85%}
.mine{margin-left:auto;background:#3457d5;color:#fff}.theirs{background:#8882}
form{display:flex;gap:8px;padding:12px;width:100%;max-width:720px;margin:auto}
textarea{flex:1;resize:none;font:inherit;padding:10px 14px;border-radius:20px;border:1px solid #8886}
button{font:inherit;padding:8px 16px;border-radius:20px;border:1px solid #8886;cursor:pointer;flex:none}
</style>
<header>${admin ? 'Your inbox' : 'MAC-CHAT'}${admin ? '' : '<button id="more" type="button" aria-label="Menu">⋮</button>'}</header>
${admin ? '<div id="list"></div>' : ''}
<div id="log"></div>
<form><textarea rows="1" maxlength="2000" placeholder="Message" required></textarea><button>Send</button></form>
<script>
const admin = ${admin};
const $ = s => document.querySelector(s);
let id = admin ? '' : localStorage.getItem('chat'), pass = '', shown = '';
if (!admin && !id) { id = crypto.randomUUID(); localStorage.setItem('chat', id); }
if (admin) pass = sessionStorage.getItem('pass') || prompt('Password') || '';
if (!admin) $('#more').onclick = () => { if (prompt('Code') === 'MAN') location.href = '/admin'; };
let newest = null;
if (admin) document.addEventListener('click', () => { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); });
function alertNew(all) {
  const times = all.flatMap(c => c.msgs.filter(m => !m.me).map(m => m.at));
  const latest = Math.max(0, ...times);
  const waiting = all.filter(c => !c.msgs.at(-1).me).length;
  document.title = waiting ? '(' + waiting + ') Inbox' : 'Inbox';
  $('header').textContent = waiting ? '🔔 ' + waiting + ' waiting for a reply' : 'Your inbox';
  if (newest !== null && latest > newest) try { new Notification('New message in MAC-CHAT'); } catch {}
  newest = latest;
}
async function api(path, body) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'x-pass': encodeURIComponent(pass) }, body: body && JSON.stringify(body) });
  if (r.status === 401) { sessionStorage.clear(); $('header').textContent = 'Wrong password. Reload to try again.'; throw 0; }
  if (!r.ok) throw 0;
  if (admin) sessionStorage.setItem('pass', pass);
  return r.json();
}
function draw(msgs) {
  const key = id + msgs.length + (msgs.at(-1)?.at || 0);
  if (key === shown) return;
  shown = key;
  $('#log').replaceChildren(...msgs.map(m => {
    const d = document.createElement('div');
    d.className = 'm ' + (m.me === admin ? 'mine' : 'theirs');
    d.textContent = m.text;
    if (!m.me) return d;
    const n = document.createElement('small');
    n.textContent = '( . _ . )';
    n.style.cssText = 'display:block;margin:0 6px 2px' + (admin ? ';text-align:right' : '');
    const w = document.createElement('div');
    w.append(n, d);
    return w;
  }));
  $('#log').scrollTop = 1e9;
}
async function load() {
  if (!admin) return draw(await api('/api/chat?id=' + id));
  const all = await api('/api/admin');
  alertNew(all);
  if (!id && all[0]) id = all[0].id;
  $('#list').replaceChildren(...all.map((c, i) => {
    const b = document.createElement('button');
    const last = c.msgs[c.msgs.length - 1];
    b.textContent = (last.me ? '' : '● ') + c.msgs[0].text.slice(0, 20);
    if (c.id === id) b.style.borderColor = '#3457d5', b.style.borderWidth = '2px';
    b.onclick = () => { id = c.id; load(); };
    return b;
  }));
  draw((all.find(c => c.id === id) || { msgs: [] }).msgs);
}
$('form').onsubmit = async e => {
  e.preventDefault();
  const t = $('textarea'), text = t.value.trim();
  if (!text || !id) return;
  try { await api(admin ? '/api/reply' : '/api/chat', { id, text }); t.value = ''; await load(); }
  catch { alert('Not sent. Wait a minute and try again.'); }
};
$('textarea').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('form').requestSubmit(); } };
(async function poll() { try { await load(); } catch {} setTimeout(poll, 3000); })();
</script>`;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0];
  const send = (code, data, type = 'application/json') => {
    res.writeHead(code, { 'content-type': type + '; charset=utf-8' });
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  if (url.pathname === '/') return send(200, page(false), 'text/html');
  if (url.pathname === '/admin') return send(200, page(true), 'text/html');
  const isAdmin = url.pathname === '/api/admin' || url.pathname === '/api/reply';
  if (isAdmin) {
    let given = '';
    try { given = decodeURIComponent(req.headers['x-pass'] || ''); } catch {}
    if ((hits.get('bad') || 0) > 30) return send(429, {});
    if (!crypto.timingSafeEqual(hash(given), hash(ADMIN_PASSWORD))) { over('bad', 30); return send(401, {}); }
  }
  if (req.method === 'GET') {
    if (url.pathname === '/api/chat') return send(200, chats[url.searchParams.get('id')] || []);
    if (url.pathname === '/api/admin') return send(200, Object.entries(chats)
      .map(([id, msgs]) => ({ id, msgs })).sort((a, b) => b.msgs.at(-1).at - a.msgs.at(-1).at));
    return send(404, {});
  }
  let raw = '';
  req.on('data', d => { raw += d; if (raw.length > 10000) req.destroy(); });
  req.on('end', () => {
    let id, text;
    try { ({ id, text } = JSON.parse(raw)); } catch { return send(400, {}); }
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) || typeof text !== 'string' || !text.trim()) return send(400, {});
    if (url.pathname === '/api/chat') {
      if (over(ip, 15) || over('all', 200) || (!chats[id] && Object.keys(chats).length >= 500)) return send(429, {});
      const msgs = chats[id] ||= [];
      if (!msgs.length || msgs.at(-1).me) notify();
      msgs.push({ me: false, text: text.slice(0, 2000), at: Date.now() });
      if (msgs.length > 200) msgs.shift();
    } else if (url.pathname === '/api/reply' && chats[id]) {
      chats[id].push({ me: true, text: text.slice(0, 2000), at: Date.now() });
    } else return send(404, {});
    save();
    send(200, {});
  });
}).listen(PORT, () => console.log('Running on ' + PORT));
