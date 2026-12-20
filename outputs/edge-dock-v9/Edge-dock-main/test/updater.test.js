const test = require('node:test');
const assert = require('node:assert/strict');
const { isNewer, pickInstaller, macAppBundle, WINDOWS_INSTALLER_ARGS, MAC_RELAUNCH_SCRIPT } = require('../updater');

test('isNewer compares versions numerically', () => {
  assert.equal(isNewer('0.10.0', '0.9.9'), true);
  assert.equal(isNewer('v1.0.0', '0.5.0'), true);
  assert.equal(isNewer('0.5.0', '0.5.0'), false);
  assert.equal(isNewer('0.4.9', '0.5.0'), false);
  assert.equal(isNewer('1.0.0', '1.0.0-beta.1'), true);
  assert.equal(isNewer('1.0.0-beta.1', '1.0.0'), false);
  assert.equal(isNewer('nonsense', '1.0.0'), false);
});

test('pickInstaller chooses the platform installer from the release', () => {
  const base = 'https://github.com/dev-howl/Edge-dock/releases/download/0.6.0/';
  const release = { assets: [
    { name: 'Edge-Dock-0.6.0-windows-x64.exe', size: 10, browser_download_url: base + 'Edge-Dock-0.6.0-windows-x64.exe' },
    { name: 'Edge-Dock-0.6.0-macos-universal.dmg', size: 20, browser_download_url: base + 'Edge-Dock-0.6.0-macos-universal.dmg' },
  ] };
  assert.equal(pickInstaller(release, 'win32').size, 10);
  assert.equal(pickInstaller(release, 'darwin').name, 'Edge-Dock-0.6.0-macos-universal.dmg');
  assert.equal(pickInstaller(release, 'linux'), null);
  const foreign = { assets: [{ name: 'x-windows-x64.exe', size: 1, browser_download_url: 'https://evil.example/x-windows-x64.exe' }] };
  assert.equal(pickInstaller(foreign, 'win32'), null);
});

test('Windows installer runs silently and relaunches the app', () => {
  assert.deepEqual(WINDOWS_INSTALLER_ARGS, ['/S', '--updated', '--force-run']);
});

test('macAppBundle finds the app bundle from the executable path', () => {
  assert.equal(macAppBundle('/Applications/Edge Dock.app/Contents/MacOS/Edge Dock'), '/Applications/Edge Dock.app');
  assert.equal(macAppBundle('/Users/me/Apps/Edge Dock.app/Contents/MacOS/Edge Dock'), '/Users/me/Apps/Edge Dock.app');
  assert.equal(macAppBundle('/usr/local/bin/electron'), null);
});

test('macOS relaunch script waits for the app, swaps it and reopens it', () => {
  const lines = MAC_RELAUNCH_SCRIPT.split('\n');
  const index = needle => lines.findIndex(line => line.includes(needle));
  assert.ok(index('kill -0') >= 0 && index('kill -0') < index('ditto "$SRC" "$DEST"'));
  assert.ok(index('ditto "$SRC" "$DEST"') < index('open "$DEST"'));
});
