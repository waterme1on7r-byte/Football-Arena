const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Reminders } = require('../reminders');

const store = () => new Reminders(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'edge-dock-')), 'reminders.json'));

test('nextWakeAt returns the earliest upcoming alarm so the app can sleep until then', () => {
  const reminders = store();
  const now = Date.now();
  reminders.preference('morning', false);
  reminders.preference('evening', false);
  reminders.preference('week', false);
  assert.equal(reminders.nextWakeAt(now), null);
  reminders.save({ title: 'Later', dueAt: now + 3_600_000, alarms: [] });
  reminders.save({ title: 'Soon', dueAt: now + 120_000, alarms: [now + 60_000] });
  assert.equal(reminders.nextWakeAt(now), now + 60_000);
});

test('nextWakeAt is null when notifications are off', () => {
  const reminders = store();
  reminders.save({ title: 'Quiet', dueAt: Date.now() + 60_000, alarms: [] });
  reminders.preference('notify', false);
  assert.equal(reminders.nextWakeAt(), null);
});
