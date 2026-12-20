const { app, BrowserWindow, ipcMain, powerMonitor, screen } = require('electron');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { Reminders } = require('./reminders');

function startReminders(dock) {
  const store = new Reminders(path.join(app.getPath('userData'), 'reminders.json'));
  let windows = [];
  let card;
  let shownId;
  let soundedId;
  let testAlert = null;
  let locked = false;
  let stopping = false;

  // A test alert is shown like a real one but never touches saved reminders.
  const currentAlert = () => testAlert ?? store.next();
  const chime = () => {
    if (store.preferences().sound && card && !card.isDestroyed()) card.webContents.send('reminder-sound');
  };
  const validDock = event => event.sender === dock()?.webContents;
  const sendDock = () => {
    const target = dock();
    if (target && !target.isDestroyed()) target.webContents.send('reminders-changed');
  };

  function closeWindows(animate = false) {
    for (const win of windows) {
      if (win.isDestroyed()) continue;
      if (animate && win.isVisible()) {
        win.webContents.executeJavaScript("document.body.classList.add('leaving')").catch(() => {});
        setTimeout(() => { if (!win.isDestroyed()) win.destroy(); }, 240);
      } else win.destroy();
    }
    windows = [];
    card = null;
    shownId = null;
  }

  function showWindows() {
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const displays = store.preferences().allDisplays ? screen.getAllDisplays() : [display];
    for (const target of displays) {
      const interactive = target.id === display.id;
      const win = new BrowserWindow({
        ...target.bounds,
        frame: false, transparent: true, hasShadow: false, resizable: false,
        movable: false, maximizable: false, minimizable: false, fullscreenable: false,
        focusable: interactive, skipTaskbar: true, show: false,
        webPreferences: {
          preload: path.join(__dirname, 'preload.js'),
          contextIsolation: true,
          backgroundThrottling: false,
        },
      });
      windows.push(win);
      if (interactive) card = win;
      win.setAlwaysOnTop(true, 'screen-saver');
      if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
      win.on('close', event => {
        if (stopping) return;
        event.preventDefault();
        if (interactive) {
          const alert = currentAlert();
          if (alert) answer(alert.id, 'close');
        }
      });
      win.once('ready-to-show', () => {
        if (win.isDestroyed()) return;
        if (interactive) {
          if (process.platform === 'darwin') app.focus({ steal: true });
          win.show();
          win.focus();
          if (soundedId !== shownId) chime();
          soundedId = shownId;
        } else win.showInactive();
      });
      win.loadFile(path.join(__dirname, 'reminder-alert.html'), { query: { passive: String(!interactive) } })
        .catch(error => {
          if (win.isDestroyed()) return;
          console.error('Reminder window could not load:', error);
          closeWindows();
        });
    }
  }

  function refresh(force = false, rebuild = false) {
    if (stopping) return;
    schedule();
    store.tick();
    const alert = locked ? null : currentAlert();
    if (!alert) {
      closeWindows(!locked);
      return;
    }
    const newAlert = shownId !== alert.id;
    if (rebuild) closeWindows();
    shownId = alert.id;
    if (!card) showWindows();
    else if (force || newAlert) {
      card.webContents.send('reminder-alert-updated', alert);
      if (newAlert && soundedId !== alert.id && card.isVisible()) {
        chime();
        soundedId = alert.id;
      }
    }
  }

  function answer(id, action, itemId) {
    if (testAlert?.id === id) testAlert = null;
    else store.answer(id, action, itemId);
    sendDock();
    refresh(true);
  }

  ipcMain.handle('reminder-state', event => validDock(event)
    ? { items: store.list(), settings: store.preferences() }
    : null);
  ipcMain.handle('reminder-save', (event, input) => {
    if (!validDock(event)) return null;
    const result = store.save(input);
    sendDock();
    refresh(true);
    return result;
  });
  ipcMain.handle('reminder-change', (event, id, action) => {
    if (validDock(event)) {
      store.change(id, action);
      sendDock();
      refresh(true);
    }
  });
  ipcMain.handle('reminder-preference', (event, key, value) => {
    if (validDock(event)) {
      store.preference(key, value);
      sendDock();
      refresh(true, key === 'allDisplays');
    }
  });
  ipcMain.handle('reminder-test-notification', event => {
    if (!validDock(event) || testAlert) return;
    const now = Date.now();
    testAlert = {
      id: randomUUID(), kind: 'test', at: now,
      items: [{ id: 'test', title: 'Test notification', details: 'This is how a reminder looks and sounds.', dueAt: now }],
    };
    refresh(true, true);
  });
  ipcMain.handle('reminder-alert', event => event.sender === card?.webContents ? currentAlert() : null);
  ipcMain.handle('reminder-answer', (event, id, action, itemId) => {
    if (event.sender === card?.webContents) answer(id, action, itemId);
  });

  // Sleep until the next reminder is due (at most five minutes, to survive clock changes).
  let wake;
  const schedule = () => {
    clearTimeout(wake);
    if (stopping) return;
    const at = store.nextWakeAt();
    const delay = at === null ? 300_000 : Math.min(300_000, Math.max(250, at - Date.now() + 40));
    wake = setTimeout(() => refresh(), delay);
  };
  powerMonitor.on('resume', () => refresh());
  powerMonitor.on('lock-screen', () => { locked = true; closeWindows(); });
  powerMonitor.on('unlock-screen', () => { locked = false; refresh(); });
  for (const name of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(name, () => { if (windows.length) refresh(true, true); });
  }
  app.on('before-quit', () => {
    stopping = true;
    clearTimeout(wake);
    closeWindows();
  });
  refresh();
}

module.exports = { startReminders };
