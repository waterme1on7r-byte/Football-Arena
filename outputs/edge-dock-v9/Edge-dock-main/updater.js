// GitHub release updater. Checks the latest release of the repository, then
// downloads the installer for this platform and launches it. It does not use
// electron-updater, so it works with the unsigned builds the workflow produces.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');

const REPO = 'dev-howl/Edge-dock';
const RELEASES_URL = `https://github.com/${REPO}/releases/`;
const DOWNLOAD_PREFIX = `${RELEASES_URL}download/`;
const LATEST_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const INSTALLER = { win32: /windows-x64\.exe$/i, darwin: /macos-universal\.dmg$/i };

class UpdateError extends Error {}

// Windows: the NSIS installer runs silently, then starts the new version.
const WINDOWS_INSTALLER_ARGS = ['/S', '--updated', '--force-run'];

// macOS: wait for Edge Dock to quit, swap the app bundle, then open the new one.
// Arguments are passed positionally, so paths never need shell escaping.
const MAC_RELAUNCH_SCRIPT = `#!/bin/sh
PID="$1"; SRC="$2"; DEST="$3"
while kill -0 "$PID" 2>/dev/null; do sleep 0.2; done
rm -rf "$DEST.old"
mv "$DEST" "$DEST.old" 2>/dev/null
if ditto "$SRC" "$DEST"; then
  rm -rf "$DEST.old" "$SRC"
else
  rm -rf "$DEST"
  mv "$DEST.old" "$DEST" 2>/dev/null
fi
xattr -cr "$DEST" 2>/dev/null
open "$DEST"
`;

// '/Applications/Edge Dock.app/Contents/MacOS/Edge Dock' -> '/Applications/Edge Dock.app'
function macAppBundle(exePath) {
  const match = /^(.*?\.app)\/Contents\/MacOS\/[^/]+$/.exec(String(exePath));
  return match ? match[1] : null;
}

const run = (command, args) => new Promise((resolve, reject) => {
  execFile(command, args, { timeout: 5 * 60_000 }, (error, stdout) => error ? reject(error) : resolve(stdout));
});

function parseVersion(text) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(String(text).trim());
  return match ? { parts: match.slice(1, 4).map(Number), pre: match[4] ?? '' } : null;
}

function isNewer(candidate, current) {
  const next = parseVersion(candidate);
  const now = parseVersion(current);
  if (!next || !now) return false;
  for (let i = 0; i < 3; i++) {
    if (next.parts[i] !== now.parts[i]) return next.parts[i] > now.parts[i];
  }
  return Boolean(now.pre) && !next.pre; // 1.0.0 is newer than 1.0.0-beta
}

function pickInstaller(release, platform = process.platform) {
  const pattern = INSTALLER[platform];
  const asset = pattern && (release.assets ?? []).find(item =>
    pattern.test(item.name) && /^[\w.-]+$/.test(item.name) && Number.isFinite(item.size) &&
    typeof item.browser_download_url === 'string' && item.browser_download_url.startsWith(DOWNLOAD_PREFIX));
  return asset ? { name: asset.name, url: asset.browser_download_url, size: asset.size } : null;
}

function startUpdater(dock) {
  const { app, ipcMain, net, shell } = require('electron');
  const headers = { 'User-Agent': `EdgeDock/${app.getVersion()}` };
  let latest = null;
  let busy = false;
  let prepared = null;

  const valid = event => event.sender === dock()?.webContents;
  const progress = percent => {
    const target = dock();
    if (target && !target.isDestroyed()) target.webContents.send('update-progress', { percent });
  };

  async function check() {
    try {
      const response = await net.fetch(LATEST_URL, {
        headers: { ...headers, Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(10_000),
      });
      if (response.status === 404) throw new UpdateError('No releases have been published yet.');
      if (response.status === 403 || response.status === 429) {
        throw new UpdateError('GitHub is limiting requests right now. Try again later.');
      }
      if (!response.ok) throw new UpdateError(`GitHub returned an error (${response.status}).`);
      const release = await response.json();
      if (!parseVersion(release.tag_name)) throw new UpdateError('The latest release has no version number.');
      const version = String(release.tag_name).replace(/^v/, '');
      const url = typeof release.html_url === 'string' && release.html_url.startsWith(RELEASES_URL)
        ? release.html_url : RELEASES_URL;
      latest = { version, url, asset: pickInstaller(release) };
      return isNewer(version, app.getVersion())
        ? { status: 'available', version, asset: latest.asset }
        : { status: 'current', version: app.getVersion() };
    } catch (error) {
      return { status: 'error', message: error instanceof UpdateError ? error.message : 'Could not reach GitHub. Check your connection.' };
    }
  }

  async function download(asset) {
    const dir = path.join(app.getPath('temp'), 'edge-dock-update');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, asset.name);
    const part = file + '.part';
    try {
      const response = await net.fetch(asset.url, { headers, signal: AbortSignal.timeout(15 * 60_000) });
      if (!response.ok || !response.body) throw new UpdateError('The download could not be started.');
      const out = fs.createWriteStream(part);
      const reader = response.body.getReader();
      let received = 0;
      let shown = -1;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          received += value.byteLength;
          if (!out.write(value)) await new Promise(resolve => out.once('drain', resolve));
          const percent = asset.size ? Math.min(100, Math.floor(received / asset.size * 100)) : 0;
          if (percent !== shown) { shown = percent; progress(percent); }
        }
      } finally {
        await new Promise(resolve => out.end(resolve));
      }
      if (asset.size && received !== asset.size) throw new UpdateError('The download was incomplete. Try again.');
      fs.renameSync(part, file);
      return file;
    } catch (error) {
      fs.rmSync(part, { force: true });
      throw error;
    }
  }

  // Windows keeps the installer; macOS unpacks the new app from the disk image so
  // that Restart only has to swap it in. Nothing is changed until Restart.
  async function prepare(file) {
    if (process.platform !== 'darwin') return { kind: 'win', file };
    const mount = fs.mkdtempSync(path.join(app.getPath('temp'), 'edge-dock-mount-'));
    const staged = path.join(path.dirname(file), 'Edge Dock.app');
    try {
      await run('hdiutil', ['attach', file, '-nobrowse', '-readonly', '-noverify', '-mountpoint', mount]);
      const bundle = fs.readdirSync(mount).find(name => name.endsWith('.app'));
      if (!bundle) throw new UpdateError('The update did not contain the app.');
      fs.rmSync(staged, { recursive: true, force: true });
      await run('ditto', [path.join(mount, bundle), staged]);
      await run('xattr', ['-cr', staged]).catch(() => {});
    } catch (error) {
      throw error instanceof UpdateError ? error : new UpdateError('The update could not be prepared.');
    } finally {
      await run('hdiutil', ['detach', mount, '-force']).catch(() => {});
      fs.rmSync(mount, { recursive: true, force: true });
    }
    const current = macAppBundle(app.getPath('exe'));
    const target = current && !current.includes('/AppTranslocation/') ? current : '/Applications/Edge Dock.app';
    let replaceable = true;
    try { fs.accessSync(path.dirname(target), fs.constants.W_OK); } catch { replaceable = false; }
    return { kind: 'mac', file, staged, target, replaceable };
  }

  async function restart() {
    if (!prepared) return { status: 'error', message: 'No update is ready.' };
    if (prepared.kind === 'win') {
      await new Promise((resolve, reject) => {
        const child = spawn(prepared.file, WINDOWS_INSTALLER_ARGS, { detached: true, stdio: 'ignore' });
        child.once('error', reject);
        child.once('spawn', () => { child.unref(); resolve(); });
      });
    } else if (!prepared.replaceable) {
      await shell.openPath(prepared.file);
      return { status: 'error', message: 'Edge Dock can’t replace itself here. Drag it to Applications from the opened disk image.' };
    } else {
      const script = path.join(path.dirname(prepared.file), 'relaunch.sh');
      fs.writeFileSync(script, MAC_RELAUNCH_SCRIPT, { mode: 0o755 });
      const child = spawn('/bin/sh', [script, String(process.pid), prepared.staged, prepared.target], { detached: true, stdio: 'ignore' });
      child.unref();
    }
    setTimeout(() => app.quit(), 300);
    return { status: 'restarting' };
  }

  ipcMain.handle('update-info', event => valid(event) ? { version: app.getVersion() } : null);
  ipcMain.handle('update-check', event => {
    if (!valid(event)) return null;
    return busy ? { status: 'error', message: 'An update is already downloading.' } : check();
  });
  ipcMain.handle('update-install', async event => {
    if (!valid(event)) return null;
    if (busy) return { status: 'error', message: 'An update is already downloading.' };
    if (!latest?.asset) return { status: 'error', message: 'Check for updates first.' };
    busy = true;
    try {
      const file = await download(latest.asset);
      prepared = await prepare(file);
      return { status: 'ready', version: latest.version };
    } catch (error) {
      const message = error instanceof UpdateError ? error.message : 'The update could not be installed.';
      return { status: 'available', version: latest.version, asset: latest.asset, message };
    } finally {
      busy = false;
    }
  });
  ipcMain.handle('update-restart', async event => {
    if (!valid(event)) return null;
    try { return await restart(); } catch { return { status: 'error', message: 'Could not restart to update. Try again.' }; }
  });
  ipcMain.handle('update-open', event => {
    if (valid(event)) void shell.openExternal(latest?.url ?? RELEASES_URL);
  });
}

module.exports = { startUpdater, isNewer, parseVersion, pickInstaller, macAppBundle, WINDOWS_INSTALLER_ARGS, MAC_RELAUNCH_SCRIPT };
