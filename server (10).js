const http = require('http'), fs = require('fs'), crypto = require('crypto');
const { ADMIN_PASSWORD, NTFY_TOPIC, SITE_URL, PORT = 3000 } = process.env;
if (!ADMIN_PASSWORD) { console.error('Set ADMIN_PASSWORD first'); process.exit(1); }

let chats = Object.create(null);
try { Object.assign(chats, JSON.parse(fs.readFileSync('data.json'))); } catch {}
let cast = { at: 0, text: '' };
const vids = new Map();
const trim = () => { while (vids.size > 1 && [...vids.values()].reduce((n, v) => n + v.data.length, 0) > 150e6) vids.delete(vids.keys().next().value); };
let closed = fs.existsSync('closed');
let helpers = [];
try { helpers = JSON.parse(fs.readFileSync('helpers.json')); } catch {}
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

const page = (admin, helper = false) => `<!doctype html><meta charset="utf-8">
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
.media,.media.reply{background:none;box-shadow:none;padding:0}
.media.reply::after{display:none}
.opt{display:block;width:100%;min-width:180px;margin:6px 0;background:#fff;color:#222;border:0;font-weight:600}
.opt:disabled{opacity:.6;cursor:default}.opt.picked{opacity:1;outline:3px solid #4ade80}
form{flex-wrap:wrap}textarea{min-width:200px}
.tool,#shut{background:light-dark(#fff,#222634);color:inherit;border:1px solid #8884;border-radius:14px;box-shadow:0 2px 6px #0002;font:inherit;padding:8px 16px}
#bar{display:flex;gap:8px;justify-content:center;padding:10px}
dialog{border:1px solid #8884;border-radius:20px;padding:20px;width:min(340px,90vw);background:light-dark(#fff,#1a1e29);color:inherit}
dialog::backdrop{background:#0008}
dialog input{display:block;width:100%;margin:8px 0;padding:12px;font:inherit;border-radius:12px;border:1px solid #8886}
#cast{margin:10px auto;width:min(720px,94%);padding:14px 18px;border-radius:16px;background:linear-gradient(135deg,#f59e0b,#ef4444);color:#fff;white-space:pre-wrap;overflow-wrap:anywhere}
#cast b{display:block;font-size:13px}#cast button{float:right}
#view{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:#000;color:#fff}
#stage{height:100%;display:flex;align-items:center;justify-content:center}
#stage>*{width:100%;height:100%;object-fit:contain}
#view button,#dl{position:absolute;top:12px;z-index:2;background:#222c;color:#fff;border:0;border-radius:24px;padding:10px 18px;font:inherit;text-decoration:none}
#shutview{left:12px}#dots{right:12px}#view #dl{top:64px;right:12px}#dl[hidden]{display:none}
</style>
<header>${admin && !helper ? '<button type="button" class="tool" id="hbtn">Helpers</button>' : ''}<span id="title">${admin ? 'Your inbox' : 'MAC-CHAT'}</span>${admin ? '<span></span>' : '<button type="button" class="tool" id="hopen" hidden>Helper inbox</button>'}${admin ? '' : '<button id="more" type="button" aria-label="Menu">⋮</button>'}</header>
${admin ? '<div id="bar"><button type="button" id="shut">Shut down: off</button><button type="button" class="tool" id="bc">Broadcast</button><button type="button" class="tool" id="mkh">Make helper</button></div><div id="list"></div>' : '<div id="cast" hidden><button type="button" class="tool">Close</button><b>Broadcast</b><span></span></div>'}
<div id="log"></div>
<form><textarea rows="1" maxlength="2000" placeholder="Message" required></textarea><button>Send</button>${!admin ? '<button type="button" class="tool" id="att">Photo/Video</button><button type="button" class="tool" id="mic">🎤 Voicemail</button><input type="file" id="ufile" accept="image/*,video/mp4,video/webm" hidden>' : ''}${admin ? '<button type="button" id="pic">Photo</button><button type="button" id="vidbtn">Video</button><button type="button" id="pollbtn">Poll</button><button type="button" id="audbtn">Audio</button><input type="file" id="afile" accept="audio/*" hidden><button type="button" id="troll">Troll</button><input type="file" id="vfile" accept="video/mp4,video/webm" hidden><input type="file" id="file" accept="image/*" hidden>' : ''}</form>
${admin ? '<dialog id="tmenu"><b>Pick a troll</b><br><button class="tool" data-kind="horn">📢 Horn</button> <button class="tool" data-kind="boom">🔊 Explosion sound</button> <button class="tool" data-kind="blast">💥 Explosion on screen</button> <button class="tool" data-kind="clown">🤡 Clown jump scare</button> <button class="tool">Cancel</button></dialog>' : ''}
${admin ? '<dialog id="hmenu"><b>Helpers</b><input id="hname" maxlength="20" placeholder="Helper name"><button type="button" class="tool" id="hadd">Add</button> <button type="button" class="tool" id="hclose">Close</button><div id="hlist"></div></dialog>' : ''}
<dialog id="view"><button type="button" id="shutview">✕</button><button type="button" id="dots" aria-label="Menu">⋮</button><a id="dl" hidden>Download</a><div id="stage"></div></dialog>
${admin ? '<dialog id="dlg"><b>Send a vote</b><input id="o1" maxlength="80" placeholder="Option 1"><input id="o2" maxlength="80" placeholder="Option 2"><button type="button" class="tool" id="psend">Send</button> <button type="button" class="tool" id="pcancel">Cancel</button></dialog>' : ''}
<script>
const admin = ${admin}, helper = ${helper}, store = helper ? 'helper' : 'pass';
const $ = s => document.querySelector(s);
let id = admin ? '' : localStorage.getItem('chat'), pass = '', shown = '';
if (!admin && !id) { id = crypto.randomUUID(); localStorage.setItem('chat', id); }
if (admin) pass = sessionStorage.getItem(store) || prompt(helper ? 'Helper code' : 'Password') || '';
if (!admin) $('#more').onclick = () => { if (prompt('Code') === 'MAN') location.href = '/admin'; };
let newest = null;
if (admin) document.addEventListener('click', () => { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); });
function alertNew(all) {
  const times = all.flatMap(c => c.msgs.filter(m => !m.me).map(m => m.at));
  const latest = Math.max(0, ...times);
  const waiting = all.filter(c => !c.msgs.at(-1).me).length;
  document.title = waiting ? '(' + waiting + ') Inbox' : 'Inbox';
  $('#title').textContent = waiting ? '🔔 ' + waiting + ' waiting for a reply' : 'Your inbox';
  if (newest !== null && latest > newest) tone(880, 0.6, 'sine', 0.3);
  if (newest !== null && latest > newest) try { new Notification('New message in MAC-CHAT'); } catch {}
  newest = latest;
}
let audio, lastTroll = null, lastAudio = null;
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
function boom() {
  if (!audio) return;
  const n = audio.sampleRate * 1.5, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const src = audio.createBufferSource(), low = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf; low.type = 'lowpass'; low.frequency.value = 900; g.gain.value = 0.7;
  src.connect(low).connect(g).connect(audio.destination);
  src.start();
}
function splash(emoji, text) {
  const e = document.createElement('div');
  e.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#000d;color:#fff;font:bold 10vmin system-ui';
  const big = document.createElement('div');
  big.textContent = emoji; big.style.fontSize = '65vmin'; big.style.lineHeight = '1.1';
  big.animate([{ transform: 'scale(.1)' }, { transform: 'scale(1.2)' }], { duration: 250, fill: 'forwards' });
  e.append(big, text);
  e.onclick = () => e.remove();
  document.body.append(e);
  setTimeout(() => e.remove(), 2000);
}
function troll(kind) {
  if (kind === 'horn') [180, 233, 311].forEach(f => tone(f, 1.2, 'sawtooth', 0.2));
  if (kind === 'boom') boom();
  if (kind === 'blast') { splash('💥', 'BOOM!'); boom(); }
  if (kind === 'clown') { splash('🤡', 'BOO!'); [740, 784, 1109].forEach(f => tone(f, 1, 'square', 0.15)); }
}
async function showHelpers() {
  const list = await api('/api/helpers');
  $('#hlist').replaceChildren(...list.map(h => {
    const row = document.createElement('p'), b = document.createElement('button');
    b.type = 'button'; b.className = 'tool'; b.textContent = 'Remove';
    b.onclick = async () => { await api('/api/helpers', { remove: h.code }); await showHelpers(); };
    row.append(h.name + ': ' + h.code + ' ', b);
    return row;
  }));
}
if (admin) {
  if (!helper) $('#hbtn').onclick = async () => { await showHelpers(); $('#hmenu').showModal(); };
  $('#mkh').onclick = async () => {
    if (!id) return;
    const add = (prompt('Name for this helper') || '').trim();
    if (!add) return;
    try { await api('/api/helpers', { add, chat: id }); alert(add + ' will get a Helper inbox button on their screen.'); }
    catch { alert('Could not add them.'); }
  };
  $('#hclose').onclick = () => $('#hmenu').close();
  $('#hadd').onclick = async () => {
    const add = $('#hname').value.trim();
    if (!add) return;
    await api('/api/helpers', { add });
    $('#hname').value = '';
    await showHelpers();
  };
  if (helper) document.querySelectorAll('#bar,#pic,#vidbtn,#audbtn,#pollbtn,#troll').forEach(e => e.style.display = 'none');
  $('#audbtn').onclick = () => $('#afile').click();
  $('#afile').onchange = async () => {
    const f = $('#afile').files[0];
    if (!f || !id) return;
    if (f.size > 25e6) alert('That file is over 25 MB.');
    else {
      const r = await fetch('/api/video?id=' + id, { method: 'POST', headers: { 'x-pass': encodeURIComponent(pass), 'content-type': f.type }, body: f }).catch(() => null);
      if (!r?.ok) alert('Audio not sent. Try an MP3, M4A or WAV file.');
      await load();
    }
    $('#afile').value = '';
  };
  $('#troll').onclick = () => { if (id) $('#tmenu').showModal(); };
  $('#tmenu').onclick = e => {
    const choice = e.target.dataset.kind;
    if (choice) api('/api/troll', { id, choice }).catch(() => alert('Troll not sent.'));
    if (e.target.tagName === 'BUTTON') $('#tmenu').close();
  };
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
let isClosed = false, lastCast = null, recorder = null;
async function upload(blob, type) {
  if (blob.size > 25e6) return alert('That file is over 25 MB. Pick a smaller one.');
  const r = await fetch('/api/upload?id=' + id, { method: 'POST', headers: { 'content-type': type }, body: blob }).catch(() => null);
  if (!r?.ok) alert('Not sent. Photos, MP4 or WebM videos and voicemails work. Wait a minute and try again.');
  await load();
}
if (!admin) {
  $('#att').onclick = () => $('#ufile').click();
  $('#ufile').onchange = async () => {
    let f = $('#ufile').files[0];
    if (!f) return;
    try {
      if (f.type.startsWith('image/')) {
        const img = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = img.width * k; c.height = img.height * k;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        f = await new Promise(done => c.toBlob(done, 'image/jpeg', 0.75));
      }
      await upload(f, f.type);
    } catch { alert('Not sent. Try another file.'); }
    $('#ufile').value = '';
  };
  $('#mic').onclick = async () => {
    if (recorder) return recorder.stop();
    $('#mic').disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const parts = [], rec = recorder = new MediaRecorder(stream);
      const timer = setTimeout(() => rec.state === 'recording' && rec.stop(), 60000);
      rec.ondataavailable = e => parts.push(e.data);
      rec.onstop = async () => {
        clearTimeout(timer);
        stream.getTracks().forEach(t => t.stop());
        recorder = null;
        $('#mic').textContent = '🎤 Voicemail';
        const type = rec.mimeType.split(';')[0];
        if (!isClosed) await upload(new Blob(parts, { type }), type.replace('video/', 'audio/'));
      };
      rec.start();
      $('#mic').textContent = '⏹ Stop and send';
    } catch { recorder = null; alert('Allow the microphone to send a voicemail.'); }
    $('#mic').disabled = isClosed;
  };
}
if (!admin) $('#cast button').onclick = () => $('#cast').hidden = true;
if (admin) {
  $('#bc').onclick = async () => {
    const text = (prompt('Broadcast to everyone') || '').trim();
    if (text) try { await api('/api/broadcast', { text }); alert('Broadcast sent'); } catch { alert('Not sent. Try again.'); }
  };
  $('#pollbtn').onclick = () => { if (id) $('#dlg').showModal(); };
  $('#pcancel').onclick = () => $('#dlg').close();
  $('#psend').onclick = async () => {
    const poll = [$('#o1').value.trim(), $('#o2').value.trim()];
    if (!poll[0] || !poll[1]) return alert('Fill in both options.');
    try { await api('/api/reply', { id, poll }); $('#dlg').close(); await load(); } catch { alert('Not sent. Try again.'); }
  };
  $('#vidbtn').onclick = () => $('#vfile').click();
  $('#vfile').onchange = async () => {
    const f = $('#vfile').files[0];
    if (!f || !id) return;
    if (f.size > 25e6) alert('That video is over 25 MB. Pick a shorter one.');
    else {
      $('#vidbtn').textContent = 'Sending…';
      const r = await fetch('/api/video?id=' + id, { method: 'POST', headers: { 'x-pass': encodeURIComponent(pass), 'content-type': f.type }, body: f }).catch(() => null);
      if (!r?.ok) alert('Video not sent. Use an MP4 or WebM file.');
      $('#vidbtn').textContent = 'Video';
      await load();
    }
    $('#vfile').value = '';
  };
}
function showClosed(v) {
  isClosed = v;
  if (admin) {
    $('#shut').textContent = 'Shut down: ' + (v ? 'ON' : 'off');
    $('#shut').style.background = v ? '#c62828' : '';
    $('#shut').style.color = v ? '#fff' : '';
  } else {
    $('textarea').disabled = v;
    document.querySelectorAll('form button').forEach(b => b.disabled = v);
    $('textarea').placeholder = v ? 'Chat is closed right now' : 'Message';
  }
}
if (admin) $('#shut').onclick = async () => {
  try { await api('/api/shutdown', { closed: !isClosed }); await load(); }
  catch { alert('That did not work. Try again.'); }
};
if (!admin) $('#hopen').onclick = () => { sessionStorage.setItem('helper', localStorage.getItem('helpercode')); location.href = '/helper'; };
async function api(path, body) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'x-pass': encodeURIComponent(pass) }, body: body && JSON.stringify(body) });
  if (r.status === 401) { sessionStorage.clear(); $('#title').textContent = 'Wrong password. Reload to try again.'; throw 0; }
  if (!r.ok) throw 0;
  if (admin) sessionStorage.setItem(store, pass);
  return r.json();
}
const nodes = new Map();
function openViewer(tag, src) {
  const e = document.createElement(tag);
  e.src = src;
  if (tag === 'video') e.controls = e.autoplay = e.playsInline = true;
  $('#stage').replaceChildren(e);
  $('#dl').href = src;
  $('#dl').download = tag === 'video' ? 'mac-chat-video' + src.slice(src.lastIndexOf('.')) : 'mac-chat-photo.jpg';
  $('#dl').hidden = true;
  $('#view').showModal();
}
$('#dots').onclick = () => $('#dl').hidden = !$('#dl').hidden;
$('#shutview').onclick = () => $('#view').close();
$('#view').onclose = () => $('#stage').replaceChildren();
function media(tag, src) {
  const e = document.createElement(tag);
  e.src = src; e.style.cssText = 'display:block;max-width:100%;max-height:320px;border-radius:14px';
  e.style.cursor = 'pointer';
  e.onclick = () => openViewer(tag, src);
  if (tag === 'video') { e.playsInline = true; e.preload = 'metadata'; e.src = src + '#t=0.1'; }
  else e.alt = 'Photo';
  e.onload = e.onloadedmetadata = () => $('#log').scrollTop = 1e9;
  return e;
}
function build(m) {
  const w = document.createElement('div'), d = document.createElement('div');
  const mine = m.me === admin;
  d.className = 'm ' + (mine ? 'mine' : 'theirs') + (m.me ? ' reply' : '') + (m.img || m.vid ? ' media' : '');
  if (m.aud) {
    const a = document.createElement('audio');
    a.controls = true; a.preload = 'metadata'; a.src = '/video?id=' + m.aud; a.style.maxWidth = '100%';
    d.append(m.me ? 'Audio' : 'Voicemail', document.createElement('br'), a);
  }
  if (m.me) {
    const n = document.createElement('small');
    n.textContent = m.by ? m.by + ' (helper)' : '( . _ . )';
    n.style.cssText = 'display:block;margin:0 6px 2px' + (admin ? ';text-align:right' : '');
    w.append(n);
  }
  if (m.img) d.append(media('img', '/img?id=' + m.img));
  else if (m.vid) d.append(media('video', '/video?id=' + m.vid), '▶ Tap to watch');
  else if (m.poll) {
    m.poll.forEach((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (m.vote === i ? ' picked' : '');
      b.textContent = (m.vote === i ? '✓ ' : '') + label;
      b.disabled = admin || m.vote !== undefined;
      b.onclick = async () => { try { await api('/api/vote', { id, at: m.at, choice: i }); await load(); } catch { alert('Vote not sent. Try again.'); } };
      d.append(b);
    });
    if (admin) d.append(m.vote === undefined ? 'No vote yet' : 'They voted: ' + m.poll[m.vote]);
  } else if (!m.aud) d.textContent = m.text;
  w.append(d);
  return w;
}
function draw(msgs) {
  const waiting = !admin && msgs.length && !msgs.at(-1).me;
  if (!admin) msgs = msgs.filter(m => !(m.me && m.aud));
  const log = $('#log'), keys = msgs.map(m => id + m.at + '|' + m.vote);
  const state = keys.join() + waiting;
  if (state === shown) return;
  shown = state;
  for (const [k, n] of nodes) if (!keys.includes(k)) { n.remove(); nodes.delete(k); }
  log.querySelector('.wait')?.remove();
  msgs.forEach((m, i) => {
    if (!nodes.has(keys[i])) nodes.set(keys[i], build(m));
    const n = nodes.get(keys[i]);
    if (log.children[i] !== n) log.insertBefore(n, log.children[i] || null);
  });
  if (waiting) {
    const w = document.createElement('div');
    w.className = 'wait';
    w.setAttribute('role', 'status');
    w.innerHTML = 'Waiting for response <i></i><i></i><i></i>';
    log.append(w);
  }
  log.scrollTop = 1e9;
}
async function load() {
  if (!admin) {
    const r = await api('/api/chat?id=' + id);
    const newAudio = r.msgs.filter(m => m.me && m.aud).at(-1);
    if (lastAudio !== null && newAudio && newAudio.at > lastAudio) new Audio('/video?id=' + newAudio.aud).play().catch(() => {});
    lastAudio = newAudio ? newAudio.at : 0;
    if (lastTroll !== null && r.troll.at > lastTroll) troll(r.troll.kind);
    lastTroll = r.troll.at;
    showClosed(r.closed);
    if (r.invite) localStorage.setItem('helpercode', r.invite);
    $('#hopen').hidden = !(r.isHelper && localStorage.getItem('helpercode'));
    if (lastCast !== null && r.cast.at > lastCast) { $('#cast span').textContent = r.cast.text; $('#cast').hidden = false; }
    lastCast = r.cast.at;
    return draw(r.msgs);
  }
  const data = await api('/api/admin'), all = data.chats;
  showClosed(data.closed);
  alertNew(all);
  if (!id && all[0]) id = all[0].id;
  $('#list').replaceChildren(...all.map((c, i) => {
    const b = document.createElement('button');
    const last = c.msgs[c.msgs.length - 1];
    b.textContent = (last.me ? '' : '● ') + (c.msgs[0].text || 'Media').slice(0, 20);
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
  if (!admin && text.toLowerCase() === 'color') {
    const light = matchMedia('(prefers-color-scheme: dark)').matches ? 22 : 82;
    document.body.style.background = 'hsl(' + Math.floor(Math.random() * 360) + ' 60% ' + light + '%)';
    t.value = '';
    return;
  }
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
    res.writeHead(code, { 'x-content-type-options': 'nosniff', 'content-type': type + '; charset=utf-8' });
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  if (url.pathname === '/') return send(200, page(false), 'text/html');
  if (url.pathname === '/admin') return send(200, page(true), 'text/html');
  if (url.pathname === '/helper') return send(200, page(true, true), 'text/html');
  const isAdmin = url.pathname === '/api/admin' || url.pathname === '/api/reply' || url.pathname === '/api/troll' || url.pathname === '/api/shutdown' || url.pathname === '/api/video' || url.pathname === '/api/broadcast' || url.pathname === '/api/helpers';
  let helper;
  if (isAdmin) {
    let given = '';
    try { given = decodeURIComponent(req.headers['x-pass'] || ''); } catch {}
    if ((hits.get('bad') || 0) > 30) return send(429, {});
    if (!crypto.timingSafeEqual(hash(given), hash(ADMIN_PASSWORD))) {
      if (['/api/admin', '/api/reply'].includes(url.pathname)) helper = helpers.find(h => h.code === given);
      if (!helper) { over('bad', 30); return send(401, {}); }
    }
  }
  if (req.method === 'GET') {
    if (url.pathname === '/api/helpers') return send(200, helpers);
    if (url.pathname === '/video') {
      const v = vids.get(url.searchParams.get('id'));
      if (!v) return send(404, {});
      const m = /^bytes=(\d+)-(\d*)/.exec(req.headers.range || ''), n = v.data.length;
      const a = m ? +m[1] : 0, z = m && m[2] ? Math.min(+m[2], n - 1) : n - 1;
      if (a > z) return send(416, {});
      res.writeHead(m ? 206 : 200, { 'content-type': v.type, 'accept-ranges': 'bytes', 'content-length': z - a + 1, ...(m && { 'content-range': `bytes ${a}-${z}/${n}` }) });
      return res.end(v.data.subarray(a, z + 1));
    }
    if (url.pathname === '/img') {
      const b = imgs.get(url.searchParams.get('id'));
      return b ? send(200, b, 'image/jpeg') : send(404, {});
    }
    if (url.pathname === '/api/chat') {
      const h = helpers.find(h => h.chat === url.searchParams.get('id')), invite = h?.invite ? h.code : undefined;
      if (invite) { delete h.invite; fs.writeFile('helpers.json', JSON.stringify(helpers), () => {}); }
      return send(200, { invite, isHelper: !!h, msgs: chats[url.searchParams.get('id')] || [], troll: trolls.get(url.searchParams.get('id')) || { at: 0 }, closed, cast });
    }
    if (url.pathname === '/api/admin') return send(200, { closed, chats: Object.entries(chats)
      .map(([id, msgs]) => ({ id, msgs })).sort((a, b) => b.msgs.at(-1).at - a.msgs.at(-1).at) });
    return send(404, {});
  }
  if (url.pathname === '/api/video') {
    const chat = chats[url.searchParams.get('id')], type = req.headers['content-type'];
    if (!chat || !/^(video\/(mp4|webm)|audio\/(mpeg|mp4|x-m4a|wav|x-wav|ogg|webm))$/.test(type)) return send(400, {});
    const parts = []; let size = 0;
    req.on('data', d => { size += d.length; if (size > 25e6) req.destroy(); else parts.push(d); });
    return req.on('end', () => {
      const vid = crypto.randomUUID() + '.' + type.split('/')[1];
      vids.set(vid, { type, data: Buffer.concat(parts) });
      trim();
      chat.push({ me: true, [type.startsWith('audio/') ? 'aud' : 'vid']: vid, at: Date.now() });
      save();
      send(200, {});
    });
  }
  if (url.pathname === '/api/upload') {
    const id = url.searchParams.get('id'), type = req.headers['content-type'];
    const kind = { 'image/jpeg': 'img', 'video/mp4': 'vid', 'video/webm': 'vid', 'audio/webm': 'aud', 'audio/mp4': 'aud', 'audio/ogg': 'aud' }[type];
    if (closed) return send(403, {});
    if (!kind || !/^[0-9a-f-]{36}$/.test(id)) return send(400, {});
    if (over('up' + ip, 5) || over('upall', 20) || (!chats[id] && Object.keys(chats).length >= 500)) return send(429, {});
    const parts = [], max = kind === 'img' ? 1.5e6 : 25e6; let size = 0;
    req.on('data', d => { size += d.length; if (size > max) req.destroy(); else parts.push(d); });
    return req.on('end', () => {
      if (closed || !size) return send(403, {});
      const data = Buffer.concat(parts);
      let name = crypto.randomUUID();
      if (kind === 'img') {
        imgs.set(name, data);
        if (imgs.size > 40) imgs.delete(imgs.keys().next().value);
      } else {
        name += '.' + type.split('/')[1];
        vids.set(name, { type, data });
        trim();
      }
      const msgs = chats[id] ||= [];
      if (!msgs.length || msgs.at(-1).me) notify();
      msgs.push({ me: false, [kind]: name, at: Date.now() });
      if (msgs.length > 200) msgs.shift();
      save();
      send(200, {});
    });
  }
  let raw = '';
  req.on('data', d => { raw += d; if (raw.length > (isAdmin ? 1500000 : 10000)) req.destroy(); });
  req.on('end', () => {
    let id, text, photo, wanted, poll, at, choice, add, remove, chat;
    try { ({ id, text, photo, closed: wanted, poll, at, choice, add, remove, chat } = JSON.parse(raw)); } catch { return send(400, {}); }
    if (helper) {
      if (!chats[id] || typeof text !== 'string' || !text.trim()) return send(400, {});
      chats[id].push({ me: true, by: helper.name, text: text.slice(0, 2000), at: Date.now() });
      save();
      return send(200, {});
    }
    if (url.pathname === '/api/helpers') {
      if (typeof add === 'string' && add.trim() && helpers.length < 10) helpers.push({ name: add.trim().slice(0, 20), code: crypto.randomBytes(5).toString('hex'), ...(typeof chat === 'string' && chats[chat] && { chat, invite: true }) });
      helpers = helpers.filter(h => h.code !== remove);
      fs.writeFile('helpers.json', JSON.stringify(helpers), () => {});
      return send(200, {});
    }
    if (url.pathname === '/api/shutdown') {
      closed = wanted === true;
      try { closed ? fs.writeFileSync('closed', '') : fs.rmSync('closed', { force: true }); } catch {}
      return send(200, {});
    }
    if (url.pathname === '/api/broadcast') {
      if (typeof text !== 'string' || !text.trim()) return send(400, {});
      cast = { at: Date.now(), text: text.slice(0, 500) };
      return send(200, {});
    }
    if (closed && url.pathname === '/api/chat') return send(403, {});
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return send(400, {});
    if (url.pathname === '/api/vote') {
      const m = chats[id]?.find(m => m.at === at && m.poll);
      if (!m || m.vote !== undefined || (choice !== 0 && choice !== 1)) return send(409, {});
      m.vote = choice;
      save();
      return send(200, {});
    }
    if (url.pathname === '/api/reply' && chats[id] && Array.isArray(poll) && poll.length === 2 && poll.every(o => typeof o === 'string' && o.trim())) {
      chats[id].push({ me: true, poll: poll.map(o => o.slice(0, 80)), at: Date.now() });
      save();
      return send(200, {});
    }
    if (url.pathname === '/api/troll') { if (!['horn', 'boom', 'blast', 'clown'].includes(choice)) return send(400, {});
      trolls.set(id, { at: Date.now(), kind: choice }); return send(200, {}); }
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
