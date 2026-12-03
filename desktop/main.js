'use strict';
const { app, BrowserWindow, protocol, ipcMain, dialog, shell, session, Menu, net, desktopCapturer } = require('electron');
const path = require('path'), fs = require('fs');
const ota = require('./ota');
let cfg = { updateUrl: '' }; try { cfg = { ...cfg, ...require('./config.json') }; } catch { /* */ }

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

let win = null, ready = false;
const REC_DIR = () => path.join(app.getPath('videos'), 'FURQON Recordings');
const HOST = 'app://furqon';

// ---------- tashqaridan kelgan fayllar (.fur ni ikki marta bosish / "Ochish") ----------
const incoming = []; let incSeq = 0;
function takeFiles(argv) {
  for (const a of argv.slice(1)) {
    if (!/\.(fur)$/i.test(a) || a.startsWith('-')) continue;
    try { const st = fs.statSync(a); if (st.isFile() && st.size < 300 * 1024 * 1024) incoming.push({ id: ++incSeq, name: path.basename(a), data: fs.readFileSync(a) }); } catch { /* */ }
  }
  if (incoming.length && win && ready) win.webContents.executeJavaScript('window.__furIncoming&&window.__furIncoming()').catch(() => { });
}
app.on('second-instance', (_e, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } takeFiles(argv); });

// ---------- yozuvlar ----------
const openRec = new Map(); // token -> { fd, file, tmp }
const safeName = n => path.basename(String(n)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-');
function recBegin(name) {
  try { fs.mkdirSync(REC_DIR(), { recursive: true }); let f = path.join(REC_DIR(), safeName(name)); const ext = path.extname(f), base = f.slice(0, -ext.length || undefined);
    for (let i = 2; fs.existsSync(f); i++) f = `${base} (${i})${ext}`;
    const tok = require('crypto').randomUUID(); openRec.set(tok, { fd: fs.openSync(f, 'w'), file: f }); return tok; } catch { return ''; }
}
function recEnd(tok, ok) {
  const o = openRec.get(tok); if (!o) return ''; openRec.delete(tok); try { fs.closeSync(o.fd); } catch { /* */ }
  if (!ok) { try { fs.unlinkSync(o.file); } catch { /* */ } return ''; }
  return JSON.stringify({ id: 'rec:' + path.basename(o.file), size: fs.statSync(o.file).size });
}
const recPath = id => { const n = String(id).startsWith('rec:') ? String(id).slice(4) : ''; if (!n || n !== path.basename(n)) return null; const f = path.join(REC_DIR(), n); return fs.existsSync(f) ? f : null; };
const mimeOf = f => (/\.mp4$/i.test(f) ? 'video/mp4' : 'video/webm');
function recList() {
  try { return JSON.stringify(fs.readdirSync(REC_DIR()).filter(n => /\.(webm|mp4)$/i.test(n)).map(n => { const st = fs.statSync(path.join(REC_DIR(), n)); return { id: 'rec:' + n, name: n, size: st.size, date: st.mtimeMs, mime: mimeOf(n) }; })); } catch { return '[]'; }
}

ipcMain.on('fur:sync', (e, op, ...a) => {
  let r = '';
  try {
    switch (op) {
      case 'version': r = JSON.stringify({ web: ota.webVer(), apk: 'Windows ' + app.getVersion() }); break;
      case 'recSaveBegin': r = recBegin(a[0]); break;
      case 'recSaveChunk': { const o = openRec.get(a[0]); r = false; if (o) { fs.writeSync(o.fd, Buffer.from(a[1], 'base64')); r = true; } break; }
      case 'recSaveEnd': r = recEnd(a[0], a[1]); break;
      case 'recList': r = recList(); break;
      case 'recDelete': { const f = recPath(a[0]); r = false; if (f) { fs.unlinkSync(f); r = true; } break; }
      case 'recWhere': r = REC_DIR().replace(app.getPath('home'), '~'); break;
      case 'incomingList': r = JSON.stringify(incoming.map(x => ({ id: x.id, name: x.name, size: x.data.length }))); break;
      case 'incomingChunk': { const x = incoming.find(y => y.id === a[0]); r = x && a[1] >= 0 && a[1] < x.data.length ? x.data.subarray(a[1], Math.min(x.data.length, a[1] + a[2])).toString('base64') : ''; break; }
    }
  } catch { r = op === 'recSaveChunk' || op === 'recDelete' ? false : ''; }
  e.returnValue = r;
});
ipcMain.on('fur:incomingDone', (_e, id) => { const i = incoming.findIndex(x => x.id === id); if (i >= 0) incoming.splice(i, 1); });
ipcMain.on('fur:recShow', (_e, id) => { const f = recPath(id); if (f) shell.showItemInFolder(f); });
ipcMain.on('fur:external', (_e, u) => { if (/^https?:\/\//i.test(u)) shell.openExternal(u); });
const saving = new Map(); // fayl nomi -> bo'laklar
ipcMain.on('fur:save', async (_e, name, b64, last) => {
  const parts = saving.get(name) ?? []; if (b64) parts.push(Buffer.from(b64, 'base64')); saving.set(name, parts); if (!last) return; saving.delete(name);
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), safeName(name)) });
  if (!r.canceled && r.filePath) { try { fs.writeFileSync(r.filePath, Buffer.concat(parts)); } catch (e) { dialog.showErrorBox('Saqlab bo‘lmadi', String(e.message || e)); } }
});

// ---------- yangilanish ----------
async function checkUpdate(manual) {
  try {
    const r = await ota.update(cfg.updateUrl);
    if (r.status === 'off') { if (manual) await dialog.showMessageBox(win, { type: 'info', message: 'Yangilanish manzili sozlanmagan', detail: 'Yangi versiyani qo‘lda o‘rnating (desktop/config.json → updateUrl).' }); }
    else if (r.status === 'none') { if (manual) await dialog.showMessageBox(win, { type: 'info', message: 'Eng so‘nggi versiya o‘rnatilgan ✓', detail: 'Veb versiyasi: ' + r.web }); }
    else { const b = await dialog.showMessageBox(win, { type: 'info', buttons: ['Hozir qayta yuklash', 'Keyinroq'], message: 'Yangi versiya yuklandi (' + r.web + ')', detail: r.notes || '' }); if (b.response === 0 && win) win.loadURL(HOST + '/index.html'); }
  } catch (e) { if (manual) dialog.showMessageBox(win, { type: 'warning', message: 'Yangilanishni tekshirib bo‘lmadi', detail: 'Internetni tekshiring. ' + (e.message || '') }); }
}
ipcMain.on('fur:update', () => { void checkUpdate(true); });

// ---------- oyna ----------
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', txt: 'text/plain; charset=utf-8', wasm: 'application/wasm', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', map: 'application/json' };
const mimeFile = f => MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
const plain = (status, text) => ({ status, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: Buffer.from(text) });
// Yozuvni ichki pleyerga uzatadi (Range bilan: video surilishi uchun)
function serveRec(range, p) {
  try {
    const id = Buffer.from(p.slice(7).replace(/\.[a-z0-9]+$/i, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'), f = recPath(id);
    if (!f) return plain(404, 'Not found');
    const total = fs.statSync(f).size, h = { 'Content-Type': mimeOf(f), 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
    let s = 0, e = total - 1, part = false; const m = /^bytes=(\d*)-(\d*)$/.exec(range || '');
    if (m && total > 0) { if (m[1] === '') { s = Math.max(0, total - Number(m[2])); } else { s = Number(m[1]); if (m[2]) e = Math.min(e, Number(m[2])); } part = s <= e && s < total; if (!part) { s = 0; e = total - 1; } }
    h['Content-Length'] = String(total ? e - s + 1 : 0); if (part) h['Content-Range'] = `bytes ${s}-${e}/${total}`;
    return { status: part ? 206 : 200, headers: h, body: total ? fs.createReadStream(f, { start: s, end: e }) : Buffer.alloc(0) };
  } catch { return plain(500, 'Error'); }
}
// Barcha so'rovlar uchun yagona mantiq; Electron versiyasiga qarab pastdagi adapter natijani formatlaydi.
function serve(urlStr, range) {
  const u = new URL(urlStr); let p; try { p = decodeURIComponent(u.pathname); } catch { return plain(400, 'Bad request'); }
  if (p.startsWith('/__rec/')) return serveRec(range, p);
  if (p === '/sw.js') return plain(404, 'Not found'); // ilova fayllari mahalliy — service worker kerak emas, OTA bilan to'qnashmasin
  if (p === '/' || p === '') p = '/index.html';
  const root = ota.webRoot(), f = path.normalize(path.join(root, p));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return plain(404, 'Not found');
  return { status: 200, headers: { 'Content-Type': mimeFile(f), 'Content-Length': String(fs.statSync(f).size), 'Cache-Control': 'no-cache' }, body: fs.createReadStream(f) };
}
function registerAppProtocol() {
  if (typeof protocol.handle === 'function') { // Electron 25+ (Windows 10/11)
    const { Readable } = require('stream');
    protocol.handle('app', req => { const r = serve(req.url, req.headers.get('range')); const b = r.body; return new Response(b && b.pipe ? Readable.toWeb(b) : b.length ? b : null, { status: r.status, headers: r.headers }); });
  } else { // Electron 22 (Windows 7/8/8.1, 32-bit) — eski API
    protocol.registerStreamProtocol('app', (req, cb) => { const r = serve(req.url, req.headers.Range || req.headers.range); cb({ statusCode: r.status, headers: r.headers, data: r.body.pipe ? r.body : Readable22(r.body) }); });
  }
}
const Readable22 = buf => { const { Readable } = require('stream'); return Readable.from([buf]); };
// ---------- ekran/oyna ulashish (getDisplayMedia): tanlash oynasi ----------
function pickSource(sources) {
  return new Promise(resolve => {
    if (process.env.FUR_PICK_CANCEL) return resolve(null);
    if (process.env.FUR_PICK_FIRST) return resolve({ source: sources[0], audio: true }); // faqat sinov uchun
    const pw = new BrowserWindow({ width: 820, height: 600, minWidth: 560, minHeight: 420, parent: win || undefined, modal: !!win, title: 'Ulashish', backgroundColor: '#030817', autoHideMenuBar: true, minimizable: false, maximizable: false, show: false,
      webPreferences: { preload: path.join(__dirname, 'picker-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
    let done = false; const fin = v => { if (done) return; done = true; ipcMain.removeListener('picker:choose', onChoose); try { pw.destroy(); } catch { /* */ } resolve(v); };
    const onChoose = (e, id, audio) => { if (e.sender !== pw.webContents) return; if (!id) return fin(null); const src = sources.find(x => x.id === id); fin(src ? { source: src, audio: !!audio } : null); };
    ipcMain.on('picker:choose', onChoose); pw.on('closed', () => fin(null)); pw.setMenu(null);
    pw.webContents.once('did-finish-load', () => {
      pw.webContents.send('picker:sources', sources.map(s => ({ id: s.id, name: s.name, screen: s.id.startsWith('screen:'), thumb: s.thumbnail.toDataURL() })), process.platform === 'win32'); pw.show();
    });
    void pw.loadFile(path.join(__dirname, 'picker.html'));
  });
}
function installDisplayMedia() {
  if (typeof session.defaultSession.setDisplayMediaRequestHandler !== 'function') return;
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 360, height: 225 } });
      const r = sources.length ? await pickSource(sources) : null;
      if (!r) return callback(undefined);
      callback(r.audio && process.platform === 'win32' ? { video: r.source, audio: 'loopback' } : { video: r.source });
    } catch { try { callback(undefined); } catch { /* */ } }
  });
}
function createWindow() {
  win = new BrowserWindow({ width: 1366, height: 820, minWidth: 900, minHeight: 600, backgroundColor: '#00060f', title: 'FURQON Online', icon: path.join(__dirname, 'build', 'icon.ico'), show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-finish-load', () => { ready = true; if (incoming.length) win.webContents.executeJavaScript('window.__furIncoming&&window.__furIncoming()').catch(() => { }); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOST + '/')) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); } });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return; const c = i.control || i.meta;
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (c && (i.key === '+' || i.key === '=')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (c && i.key === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (c && i.key === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
    else if (c && i.key.toLowerCase() === 'r') { win.webContents.reload(); e.preventDefault(); }
  });
  win.on('closed', () => { win = null; ready = false; });
  void win.loadURL(HOST + '/index.html');
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  registerAppProtocol(); installDisplayMedia();
  const allowed = ['media', 'display-capture', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'mediaKeySystem'];
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(allowed.includes(perm) && wc.getURL().startsWith(HOST + '/')));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => allowed.includes(perm));
  takeFiles(process.argv); createWindow();
  if (cfg.updateUrl) setTimeout(() => { void checkUpdate(false); }, 6000);
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
