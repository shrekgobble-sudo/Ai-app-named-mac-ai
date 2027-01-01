const http = require('http'), fs = require('fs'), crypto = require('crypto');
const { ADMIN_PASSWORD, NTFY_TOPIC, SITE_URL, PORT = 3000 } = process.env;
if (!ADMIN_PASSWORD) { console.error('Set ADMIN_PASSWORD first'); process.exit(1); }

let chats = Object.create(null);
try { Object.assign(chats, JSON.parse(fs.readFileSync('data.json'))); } catch {}
let closed = fs.existsSync('closed');
const save = () => fs.writeFile('data.json', JSON.stringify(chats), () => {});
const hits = new Map(), imgs = new Map(), trolls = new Map();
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
body{background:light-dark(#f7f8fc,#0f1117)}
header{background:light-dark(#fff,#161923);border:0;box-shadow:0 1px 10px #0002;font-size:18px;letter-spacing:.02em}
.m{box-shadow:0 2px 8px #0002}
.theirs{background:light-dark(#fff,#222634)}
.mine{background:linear-gradient(135deg,#4f6bed,#7c4dde)}
.reply{position:relative;overflow:hidden;color:#fff;background:linear-gradient(135deg,#6d5dfc,#b44fd8);box-shadow:0 0 16px #8b5cf680}
.reply::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,#0000 35%,#fff6 50%,#0000 65%);transform:translateX(-100%);animation:shine 3s infinite;pointer-events:none}
@keyframes shine{40%,100%{transform:translateX(100%)}}
textarea{background:light-dark(#fff,#1a1e29);padding:12px 18px;border-radius:24px}
textarea:focus{outline:2px solid #7c4dde;border-color:transparent}
form button{background:linear-gradient(135deg,#4f6bed,#7c4dde);color:#fff;border:0;font-weight:600;border-radius:24px;padding:8px 22px}
#more{background:none;border:0;font-size:22px;padding:0 8px}
#list button{background:light-dark(#fff,#1a1e29);color:inherit}
.wait{opacity:.7;font-size:14px;margin:0 6px 12px}
.wait i{display:inline-block;width:6px;height:6px;margin-left:4px;border-radius:50%;background:currentColor;animation:bounce 1.2s infinite}
.wait i:nth-child(2){animation-delay:.2s}.wait i:nth-child(3){animation-delay:.4s}
@keyframes bounce{30%{transform:translateY(-6px)}}
@media(prefers-reduced-motion:reduce){.reply::after,.wait i{animation:none}}
</style>
<header>${admin ? 'Your inbox' : 'MAC-CHAT'}${admin ? '' : '<button id="more" type="button" aria-label="Menu">⋮</button>'}</header>
${admin ? '<button type="button" id="shut" style="margin:8px auto 0;font:inherit;padding:8px 18px;border-radius:20px">Shut down: off</button><div id="list"></div>' : ''}
<div id="log"></div>
<form><textarea rows="1" maxlength="2000" placeholder="Message" required></textarea><button>Send</button>${admin ? '<button type="button" id="pic">Photo</button><button type="button" id="troll">Troll</button><input type="file" id="file" accept="image/*" hidden>' : ''}</form>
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
  if (newest !== null && latest > newest) tone(880, 0.6, 'sine', 0.3);
  if (newest !== null && latest > newest) try { new Notification('New message in MAC-CHAT'); } catch {}
  newest = latest;
}
let audio, lastTroll = null;
function unlock() { audio ||= new AudioContext(); audio.resume(); }
document.addEventListener('pointerdown', unlock);
document.addEventListener('keydown', unlock);
function tone(freq, secs, type, vol) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + secs);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + secs);
}
if (admin) {
  $('#troll').onclick = () => { if (id) api('/api/troll', { id }).catch(() => {}); };
  $('#pic').onclick = () => $('#file').click();
  $('#file').onchange = async () => {
    const f = $('#file').files[0], to = id;
    if (!f || !to) return;
    try {
      const img = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      await api('/api/reply', { id: to, photo: c.toDataURL('image/jpeg', 0.75) });
      await load();
    } catch { alert('Photo not sent. Try another one.'); }
    $('#file').value = '';
  };
}
let isClosed = false;
function showClosed(v) {
  isClosed = v;
  if (admin) {
    $('#shut').textContent = 'Shut down: ' + (v ? 'ON' : 'off');
    $('#shut').style.background = v ? '#c62828' : '';
    $('#shut').style.color = v ? '#fff' : '';
  } else {
    $('textarea').disabled = $('form button').disabled = v;
    $('textarea').placeholder = v ? 'Chat is closed right now' : 'Message';
  }
}
if (admin) $('#shut').onclick = async () => {
  try { await api('/api/shutdown', { closed: !isClosed }); await load(); }
  catch { alert('That did not work. Try again.'); }
};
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
    d.className = 'm ' + (m.me === admin ? 'mine' : 'theirs') + (m.me ? ' reply' : '');
    d.textContent = m.text || '';
    if (m.img) {
      const p = new Image();
      p.src = '/img?id=' + m.img;
      p.alt = 'Photo';
      p.style.cssText = 'display:block;max-width:100%;max-height:300px;border-radius:10px';
      p.onload = () => $('#log').scrollTop = 1e9;
      d.append(p);
    }
    if (!m.me) return d;
    const n = document.createElement('small');
    n.textContent = '( . _ . )';
    n.style.cssText = 'display:block;margin:0 6px 2px' + (admin ? ';text-align:right' : '');
    const w = document.createElement('div');
    w.append(n, d);
    return w;
  }));
  if (!admin && msgs.length && !msgs.at(-1).me) {
    const w = document.createElement('div');
    w.className = 'wait';
    w.setAttribute('role', 'status');
    w.innerHTML = 'Waiting for response <i></i><i></i><i></i>';
    $('#log').append(w);
  }
  $('#log').scrollTop = 1e9;
}
async function load() {
  if (!admin) {
    const r = await api('/api/chat?id=' + id);
    if (lastTroll !== null && r.troll > lastTroll) [180, 233, 311].forEach(f => tone(f, 1.2, 'sawtooth', 0.2));
    lastTroll = r.troll;
    showClosed(r.closed);
    return draw(r.msgs);
  }
  const data = await api('/api/admin'), all = data.chats;
  showClosed(data.closed);
  alertNew(all);
  if (!id && all[0]) id = all[0].id;
  $('#list').replaceChildren(...all.map((c, i) => {
    const b = document.createElement('button');
    const last = c.msgs[c.msgs.length - 1];
    b.textContent = (last.me ? '' : '● ') + (c.msgs[0].text || 'Photo').slice(0, 20);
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
  const isAdmin = url.pathname === '/api/admin' || url.pathname === '/api/reply' || url.pathname === '/api/troll' || url.pathname === '/api/shutdown';
  if (isAdmin) {
    let given = '';
    try { given = decodeURIComponent(req.headers['x-pass'] || ''); } catch {}
    if ((hits.get('bad') || 0) > 30) return send(429, {});
    if (!crypto.timingSafeEqual(hash(given), hash(ADMIN_PASSWORD))) { over('bad', 30); return send(401, {}); }
  }
  if (req.method === 'GET') {
    if (url.pathname === '/img') {
      const b = imgs.get(url.searchParams.get('id'));
      return b ? send(200, b, 'image/jpeg') : send(404, {});
    }
    if (url.pathname === '/api/chat') return send(200, { msgs: chats[url.searchParams.get('id')] || [], troll: trolls.get(url.searchParams.get('id')) || 0, closed });
    if (url.pathname === '/api/admin') return send(200, { closed, chats: Object.entries(chats)
      .map(([id, msgs]) => ({ id, msgs })).sort((a, b) => b.msgs.at(-1).at - a.msgs.at(-1).at) });
    return send(404, {});
  }
  let raw = '';
  req.on('data', d => { raw += d; if (raw.length > (isAdmin ? 1500000 : 10000)) req.destroy(); });
  req.on('end', () => {
    let id, text, photo, wanted;
    try { ({ id, text, photo, closed: wanted } = JSON.parse(raw)); } catch { return send(400, {}); }
    if (url.pathname === '/api/shutdown') {
      closed = wanted === true;
      try { closed ? fs.writeFileSync('closed', '') : fs.rmSync('closed', { force: true }); } catch {}
      return send(200, {});
    }
    if (closed && url.pathname === '/api/chat') return send(403, {});
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return send(400, {});
    if (url.pathname === '/api/troll') { trolls.set(id, Date.now()); return send(200, {}); }
    if (url.pathname === '/api/reply' && chats[id] && typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,')) {
      const img = crypto.randomUUID();
      imgs.set(img, Buffer.from(photo.split(',')[1], 'base64'));
      if (imgs.size > 40) imgs.delete(imgs.keys().next().value);
      chats[id].push({ me: true, img, at: Date.now() });
      save();
      return send(200, {});
    }
    if (typeof text !== 'string' || !text.trim()) return send(400, {});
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
