let reminderState;
const reminderDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

async function refreshReminderState() {
  if (!api.reminderState) return;
  reminderState = await api.reminderState();
  dock();
  if (ui.v === 'reminders' || ui.v === 'settings') panel();
  else if (ui.v === 'editor' && !document.activeElement?.matches('textarea, input')) panel();
}

function reminderDateFields(timestamp) {
  const date = new Date(timestamp ?? Date.now() + 60 * 60_000);
  const local = new Date(+date - date.getTimezoneOffset() * 60_000).toISOString();
  return [local.slice(0, 10), local.slice(11, 16)];
}

function alarmFields(at) {
  const [date, time] = reminderDateFields(at);
  return `<div class="reminder-alarm">
    <input name="alarmDate" type="date" aria-label="Alarm date" value="${date}" required>
    <input name="alarmTime" type="time" aria-label="Alarm time" value="${time}" required>
    <button type="button" class="edit-icon" data-reminder-alarm="remove" aria-label="Remove alarm" data-tooltip="Remove alarm">×</button>
  </div>`;
}

const reminderDot = item => item.color && item.color.toLowerCase() !== REMINDER_COLOR
  ? `<i class="rem-dot" style="background:${esc(item.color)}" aria-hidden="true"></i>` : '';

function reminderPane() {
  if (ui.v === 'reminder-edit') {
    const item = reminderState?.items.find(entry => entry.id === ui.reminderId);
    const [date, time] = reminderDateFields(item?.dueAt);
    return `<h3 class="settings-heading">${ic('pack-bell')}${item ? 'Edit reminder' : 'New reminder'}</h3>
      <form id="reminder-form">
        <section class="settings-group reminder-group" aria-labelledby="reminder-details">
          <h4 id="reminder-details">Reminder</h4>
          <div class="group-body">
            <label>Name<input name="title" maxlength="120" required value="${esc(item?.title ?? '')}"></label>
            <label>Details<textarea name="details" maxlength="2000" rows="3">${esc(item?.details ?? '')}</textarea></label>
            <div class="reminder-fields">
              <label>Date<input type="date" name="date" value="${date}" required></label>
              <label>Time<input type="time" name="time" value="${time}" required></label>
            </div>
            <input type="hidden" name="color" value="${item?.color || REMINDER_COLOR}">
            <div class="note-edit-color"><span>Color</span>${swatches('rcolor', item?.color || REMINDER_COLOR)}</div>
          </div>
        </section>
        <section class="settings-group reminder-group" aria-labelledby="reminder-alarms">
          <h4 id="reminder-alarms">Extra alarms</h4>
          <div class="group-body">
            <fieldset class="reminder-alarms">
              <legend class="sr-only">Extra alarms</legend>
              <div class="reminder-alarm-list">${(item?.alarms ?? []).map(alarmFields).join('')}</div>
              <button type="button" class="pill" data-reminder-alarm="add">${ic('plus')}Add alarm</button>
            </fieldset>
          </div>
        </section>
        <div class="reminder-pane-actions">
          ${item ? `<button type="button" class="pill danger" data-a="remove-reminder" data-id="${item.id}">Delete</button>` : ''}
          <button type="button" class="pill" data-a="reminder-list">Cancel</button>
          <button type="submit" class="pill reminder-primary">Save reminder</button>
        </div>
        <p class="hint" role="status" id="reminder-form-status"></p>
      </form>`;
  }
  const pending = reminderState?.items.filter(item => !item.completedAt) ?? [];
  const completed = reminderState?.items.filter(item => item.completedAt) ?? [];
  const row = item => `<div class="reminder-row">
    <button type="button" class="row sm" data-a="edit-reminder" data-id="${item.id}"><span class="rem-glyph">${ic('pack-bell')}</span><span class="nm">${esc(item.title)}</span>${reminderDot(item)}<em>${esc(reminderDate.format(item.dueAt))}</em></button>
    ${item.completedAt ? '' : `<button type="button" class="edit-icon" data-a="complete-reminder" data-id="${item.id}" aria-label="Complete ${esc(item.title)}" data-tooltip="Complete">${ic('check')}</button>`}
  </div>`;
  const list = !reminderState ? '<p class="hint">Loading reminders…</p>' : pending.map(row).join('') || '<p class="hint">No pending reminders.</p>';
  return `<h3 class="settings-heading reminder-list-heading">${ic('pack-bell')}Reminders<button type="button" class="pill" data-a="add-reminder">Add reminder</button></h3>
    <section class="settings-group reminder-list-group" aria-label="Pending reminders">${list}</section>
    ${completed.length ? `<details class="note-disclosure" data-detail="completed-reminders"><summary>${ic('check')}<span>Completed</span><small>${completed.length}</small></summary>${completed.map(row).join('')}</details>` : ''}`;
}

function reminderPreferences() {
  const settings = reminderState?.settings;
  if (!settings) return '';
  const checkbox = (key, label) => `<label class="reminder-switch"><span>${label}</span><input type="checkbox" data-reminder-setting="${key}" ${settings[key] ? 'checked' : ''}></label>`;
  const schedule = (key, label) => `<div class="reminder-schedule">
    ${checkbox(key, label)}
    <input type="time" aria-label="${label} time" data-reminder-setting="${key}Time" value="${settings[key + 'Time']}" ${settings[key] ? '' : 'disabled'}>
  </div>`;
  return `<section class="settings-group reminder-settings" aria-labelledby="notification-settings">
    <h4 id="notification-settings">Notifications</h4>
    ${checkbox('notify', 'Reminder alerts')}
    <div class="reminder-schedule">${checkbox('sound', 'Notification sound')}<button type="button" class="pill" data-a="test-reminder-sound">Test</button></div>
    <div class="reminder-schedule"><span class="reminder-switch">Test notification</span><button type="button" class="pill" data-a="test-reminder-notification">Test</button></div>
    ${checkbox('allDisplays', 'Dim all displays')}
    ${schedule('morning', 'Daily morning list')}
    ${schedule('week', 'Monday weekly plan')}
    ${schedule('evening', 'Daily evening review')}
  </section>`;
}

function readAlarms(root) {
  return [...root.querySelectorAll('.reminder-alarm')].map(row =>
    new Date(row.querySelector('[name=alarmDate]').value + 'T' + row.querySelector('[name=alarmTime]').value).getTime());
}

async function saveReminder(form) {
  const fields = new FormData(form);
  const status = document.getElementById('reminder-form-status');
  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  try {
    await api.reminderSave({
      id: ui.reminderId,
      title: fields.get('title'),
      details: fields.get('details'),
      dueAt: new Date(fields.get('date') + 'T' + fields.get('time')).getTime(),
      alarms: readAlarms(form),
      color: fields.get('color'),
    });
    await refreshReminderState();
    if (form.isConnected) open('reminders');
  } catch (error) {
    status.textContent = error.message.replace(/^.*?Error: /, '');
  } finally {
    button.disabled = false;
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-reminder-alarm]');
  if (!button) return;
  const form = button.closest('form, .note-reminder');
  if (button.dataset.reminderAlarm === 'remove') {
    const row = button.closest('.reminder-alarm');
    const next = row.nextElementSibling ?? row.previousElementSibling;
    row.remove();
    (next?.querySelector('input') ?? form.querySelector('[data-reminder-alarm=add]')).focus();
    return;
  }
  const date = form.querySelector('[name=date], #note-reminder-date').value;
  const time = form.querySelector('[name=time], #note-reminder-time').value;
  const due = new Date(date + 'T' + time).getTime();
  const list = form.querySelector('.reminder-alarm-list');
  const last = list.lastElementChild;
  const previous = last && new Date(last.querySelector('[name=alarmDate]').value + 'T' +
    last.querySelector('[name=alarmTime]').value).getTime();
  const anchor = Number.isFinite(previous) ? previous : due;
  list.insertAdjacentHTML('beforeend', alarmFields(Number.isFinite(anchor) ? anchor - 15 * 60_000 : undefined));
  list.lastElementChild.querySelector('input').focus();
});
