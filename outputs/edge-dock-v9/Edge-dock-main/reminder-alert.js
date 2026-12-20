const card = document.getElementById('reminder-card');
const heading = document.getElementById('alert-title');
const context = document.getElementById('alert-context');
const details = document.getElementById('alert-details');
const rows = document.getElementById('alert-rows');
const actions = document.getElementById('alert-actions');
const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
let current;
let responding = false;

async function answer(action, itemId) {
  if (!current || responding) return;
  responding = true;
  try { await api.reminderAnswer(current.id, action, itemId); }
  finally { responding = false; }
}

function button(text, action, primary = false, itemId) {
  const element = document.createElement('button');
  element.textContent = text;
  element.classList.toggle('primary', primary);
  element.addEventListener('click', () => { void answer(action, itemId); });
  return element;
}

function renderRows(title, items, kind) {
  if (!items.length) return;
  const group = document.createElement('section');
  if (title) {
    const label = document.createElement('h2');
    label.textContent = title;
    group.append(label);
  }
  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'alert-row';
    const name = document.createElement('span');
    name.textContent = item.title;
    if (item.details) {
      const extra = document.createElement('small');
      extra.textContent = item.details;
      name.append(extra);
    }
    const due = document.createElement('time');
    due.textContent = (kind === 'week' || kind === 'catchup' ? date.format(item.dueAt) + ' · ' : '') + time.format(item.dueAt);
    row.append(name, due);
    if (kind === 'evening' || kind === 'catchup') {
      const complete = button('Complete', 'complete-item', false, item.id);
      complete.setAttribute('aria-label', 'Complete ' + item.title);
      row.append(complete);
    }
    group.append(row);
  }
  rows.append(group);
}

const ping = new Audio('assets/ping.wav');
ping.volume = 0.85;
function playPing() {
  ping.currentTime = 0;
  void ping.play().catch(() => {});
}

function render(alert) {
  if (!alert) return;
  const newAlert = current?.id !== alert.id;
  current = alert;
  card.hidden = false;
  rows.replaceChildren();
  actions.replaceChildren(button('Close', 'close'));
  details.hidden = true;
  if (alert.kind === 'test') {
    const [item] = alert.items;
    heading.textContent = item.title;
    context.textContent = 'Preview · ' + date.format(alert.at) + ' · ' + time.format(alert.at);
    details.textContent = item.details;
    details.hidden = false;
    actions.replaceChildren(button('Close', 'close', true));
  } else if (alert.kind === 'due') {
    const [item] = alert.items;
    heading.textContent = item.title;
    const label = alert.snoozed ? 'Snoozed reminder' : alert.origin === item.dueAt ? 'Reminder due' : 'Reminder alarm';
    context.textContent = label + ' · ' + date.format(alert.at) + ' · ' + time.format(alert.at);
    details.textContent = item.details;
    details.hidden = !item.details;
    actions.append(button('Snooze 15 min', 'snooze'), button('Complete', 'complete', true));
  } else {
    context.textContent = date.format(alert.at) + ' · ' + time.format(alert.at);
    heading.textContent = { morning: 'Today’s reminders', week: 'Weekly to-do list', evening: 'Evening review', catchup: 'Missed reminders' }[alert.kind];
    if (alert.kind === 'week') {
      const nextWeek = new Date(alert.at);
      nextWeek.setHours(0, 0, 0, 0);
      nextWeek.setDate(nextWeek.getDate() + 7);
      renderRows('Overdue', alert.items.filter(item => item.dueAt < alert.at), alert.kind);
      renderRows('This week', alert.items.filter(item => item.dueAt >= alert.at && item.dueAt < +nextWeek), alert.kind);
      renderRows('Later', alert.items.filter(item => item.dueAt >= +nextWeek), alert.kind);
    } else renderRows('', alert.items, alert.kind);
    if (alert.kind === 'evening' || alert.kind === 'catchup') actions.append(button('Complete all', 'complete-all', true));
  }
  if (newAlert || !card.contains(document.activeElement)) card.focus({ preventScroll: true });
}

if (new URLSearchParams(location.search).get('passive') !== 'true') {
  api.onReminderAlert(render);
  api.onReminderSound?.(playPing);
  void api.reminderAlert().then(render);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      void answer('close');
    }
  });
}
