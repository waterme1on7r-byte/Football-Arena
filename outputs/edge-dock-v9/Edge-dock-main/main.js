const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, nativeImage, clipboard, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('node:child_process');
const { startReminders } = require('./reminder-controller');
const { startUpdater } = require('./updater');
app.setName('Edge Dock');
const MAX_OVERLAY_WIDTH = 840;
const primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) app.quit();
let win, tray;
let dockEdge = "right";
let hideAppIcon = true;
let alwaysOnTop = true;
const visibilityLabel = process.platform === 'darwin' ? 'Hide from macOS Dock' : 'Hide from Windows taskbar';
const file = () => path.join(app.getPath('userData'), 'notes.json');

function overlayBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const width = Math.min(MAX_OVERLAY_WIDTH, wa.width);
  const space = wa.width - width;
  const offset = dockEdge === "left" ? 0 : dockEdge === "top" ? Math.round(space / 2) : space;
  return { x: wa.x + offset, y: wa.y, width, height: wa.height };
}

function repositionOverlay() {
  if (win && !win.isDestroyed()) win.setBounds(overlayBounds());
}

function applyAlwaysOnTop() {
  if (!win || win.isDestroyed()) return;
  if (alwaysOnTop) win.setAlwaysOnTop(true, 'floating');
  else win.setAlwaysOnTop(false);
}

function createWindow() {
  const settings = loadData()?.set;
  const edge = settings?.edge;
  hideAppIcon = settings?.hideAppIcon !== false;
  alwaysOnTop = settings?.alwaysOnTop !== false;
  if (["left", "right", "top"].includes(edge)) dockEdge = edge;
  win = new BrowserWindow({
    ...overlayBounds(),
    icon: path.join(__dirname, 'assets/pin-and-ping.png'),
    title: 'Edge Dock',
    frame: false, transparent: true, hasShadow: false, resizable: false,
    alwaysOnTop, skipTaskbar: hideAppIcon, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, spellcheck: false },
  });
  applyAlwaysOnTop();
  win.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());
}

function applyAppIconVisibility() {
  if (process.platform === 'win32') win.setSkipTaskbar(hideAppIcon);
  if (process.platform === 'darwin') {
    app.setActivationPolicy(hideAppIcon ? 'accessory' : 'regular');
  }
}

function createTray() {
  const image = name => nativeImage.createFromPath(path.join(__dirname, 'assets', name));
  const glyph = image('edge-dockTemplate.png');
  if (process.platform === 'darwin') glyph.setTemplateImage(true);
  tray = new Tray(process.platform === 'win32' && nativeTheme.shouldUseDarkColors
    ? image('edge-dock-tray-white.png') : glyph);
  if (process.platform !== 'win32') return;

  const whiteGlyph = image('edge-dock-tray-white.png');
  let pendingUpdate;
  let revision = 0;
  function updateTrayTheme() {
    const current = ++revision;
    clearTimeout(pendingUpdate);
    pendingUpdate = setTimeout(() => {
      execFile('reg.exe', [
        'query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize',
        '/v', 'SystemUsesLightTheme',
      ], { windowsHide: true, timeout: 3000 }, (error, stdout) => {
        if (current !== revision || tray.isDestroyed()) return;
        const value = error ? undefined : stdout.match(/REG_DWORD\s+0x([\da-f]+)/i)?.[1];
        const darkTaskbar = value === undefined ? nativeTheme.shouldUseDarkColors : parseInt(value, 16) === 0;
        tray.setImage(darkTaskbar ? whiteGlyph : glyph);
      });
    }, 120);
  }
  win.hookWindowMessage(0x001a, updateTrayTheme); // WM_SETTINGCHANGE
  nativeTheme.on('updated', updateTrayTheme);
  updateTrayTheme();
}

function showCapture() { win.show(); win.focus(); win.webContents.send('capture'); }
app.on('second-instance', () => {
  if (!win || win.isDestroyed()) return;
  win.show();
  win.focus();
});

app.whenReady().then(() => {
  if (!primaryInstance) return;
  createWindow();
  applyAppIconVisibility();
  startReminders(() => win);
  startUpdater(() => win);
  screen.on("display-metrics-changed", repositionOverlay);
  screen.on("display-added", repositionOverlay);
  screen.on("display-removed", repositionOverlay);
  createTray();
  tray.setToolTip('Edge Dock');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show dock', click: () => win.show() },
    { label: 'Quick capture', click: showCapture },
    { label: 'Reminders', click: () => { win.show(); win.focus(); win.webContents.send('open-reminders'); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
  globalShortcut.register('CommandOrControl+Shift+N', showCapture);
});
function loadData() {
  let text;
  try { text = fs.readFileSync(file(), 'utf8'); } catch { return null; }
  try { return JSON.parse(text); } catch {
    // Never let a damaged file be overwritten by a fresh start: keep a copy first.
    try { fs.copyFileSync(file(), path.join(app.getPath('userData'), `notes.corrupt-${Date.now()}.json`)); } catch {}
    return null;
  }
}
ipcMain.handle('load', loadData);
ipcMain.handle('app-icon-visibility-label', () => visibilityLabel);
ipcMain.handle('read-clipboard-image', event => {
  if (event.sender !== win?.webContents) return null;
  const image = clipboard.readImage();
  return image.isEmpty() ? null : image.toPNG().toString('base64');
});
ipcMain.handle('copy-clipboard-image', (event, source) => {
  if (event.sender !== win?.webContents || typeof source !== 'string' || !source.startsWith('data:image/png;base64,')) return false;
  const image = nativeImage.createFromDataURL(source);
  if (image.isEmpty()) return false;
  clipboard.writeImage(image);
  return true;
});
ipcMain.on('edge', (event, edge) => {
  if (event.sender !== win?.webContents || !["left", "right", "top"].includes(edge) || dockEdge === edge) return;
  dockEdge = edge;
  repositionOverlay();
});
ipcMain.on('save', (event, d) => {
  if (event.sender !== win?.webContents) return;
  // Write to a temporary file and rename, so a crash can never leave half a file behind.
  const target = file(), temporary = target + '.tmp';
  fs.writeFileSync(temporary, JSON.stringify(d));
  fs.renameSync(temporary, target);
  const onTop = d.set?.alwaysOnTop !== false;
  if (onTop !== alwaysOnTop) {
    alwaysOnTop = onTop;
    applyAlwaysOnTop();
  }
  const hide = d.set?.hideAppIcon !== false;
  if (hide === hideAppIcon) return;
  hideAppIcon = hide;
  applyAppIconVisibility();
});
// While the dock is tucked away (peek mode) the overlay ignores the mouse completely, so the
// page receives no events and idles. The cursor is watched here instead, at a low rate, and
// hovering the handle wakes the dock whichever app has focus.
let peekZone = null, peekPoll = null;
function stopPeekWatch() {
  clearInterval(peekPoll);
  peekPoll = null;
  peekZone = null;
}
function watchPeek(zone) {
  stopPeekWatch();
  if (!zone || !win || win.isDestroyed()) {
    return;
  }
  const bounds = win.getBounds(), grow = 8;
  peekZone = { left: bounds.x + zone.x - grow, top: bounds.y + zone.y - grow, right: bounds.x + zone.x + zone.width + grow, bottom: bounds.y + zone.y + zone.height + grow };
  win.setIgnoreMouseEvents(true);
  peekPoll = setInterval(() => {
    if (!win || win.isDestroyed()) return stopPeekWatch();
    const p = screen.getCursorScreenPoint(), z = peekZone;
    if (!z || p.x < z.left || p.x > z.right || p.y < z.top || p.y > z.bottom) return;
    stopPeekWatch();
    win.setIgnoreMouseEvents(false);
    win.webContents.send('peek-wake');
  }, 120);
}
ipcMain.on('peek-zone', (event, zone) => {
  if (event.sender !== win?.webContents) return;
  const valid = zone && [zone.x, zone.y, zone.width, zone.height].every(Number.isFinite);
  watchPeek(valid ? zone : null);
});
ipcMain.on('ignore', (_, v) => { if (win && !peekPoll) win.setIgnoreMouseEvents(v, { forward: true }); });
ipcMain.on('login', (_, v) => app.setLoginItemSettings({ openAtLogin: !!v }));
ipcMain.on('hide', () => process.platform === 'darwin' && win.blur());
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => e.preventDefault());
