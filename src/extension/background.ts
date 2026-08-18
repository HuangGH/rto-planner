import {
  buildRtoSummary,
  formatDate,
  getDueRtoNotification,
  getHolidayCalendar,
  isReminderTimeDue,
  isWeeklyReminderDue,
  type AppLanguage,
  type NotificationKind,
  type RtoAlertScope,
  type RtoState
} from "../core/rto.js";
import { getNotificationText } from "./notification-text.js";
import { readState, writeState } from "./storage.js";

const CHECK_ALARM = "rto-check";
const APP_PAGE = "app.html";

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(CHECK_ALARM, { periodInMinutes: 15 });
  void checkNotifications();
});

chrome.runtime.onStartup.addListener(() => {
  void checkNotifications();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CHECK_ALARM) {
    void checkNotifications();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "rtoPlannerState" in changes) {
    void checkNotifications();
  }
});

chrome.action.onClicked.addListener(() => {
  void openAppPage();
});

async function openAppPage(): Promise<void> {
  const url = chrome.runtime.getURL(APP_PAGE);
  const [existing] = await chrome.tabs.query({ url });
  if (existing?.id !== undefined) {
    await chrome.tabs.update(existing.id, { active: true });
    if (existing.windowId !== undefined) {
      await chrome.windows.update(existing.windowId, { focused: true });
    }
    return;
  }

  await chrome.tabs.create({ url });
}

async function checkNotifications(): Promise<void> {
  const state = await readState();
  const today = formatDate(new Date());
  const year = Number(today.slice(0, 4));
  const calendar = getHolidayCalendar(year, state);

  if (!calendar) {
    if (!hasSent(state, today, "holidayData")) {
      await showMissingHolidayDataNotification(year, state.settings.language);
      markSent(state, today, "holidayData");
      await writeState(state);
    }
  } else if (isReminderTimeDue(new Date(), state.settings.dailyReminderTime)) {
    const summary = buildRtoSummary(today, state, calendar);
    const kind = getDueRtoNotification(summary, state.settings);
    if (kind && !hasSent(state, today, kind)) {
      await showRtoNotification(kind, summary[kind].availableWfhPtoDays, state.settings.language);
      markSent(state, today, kind);
      await writeState(state);
    }
  }

  if (
    state.settings.customReminderEnabled &&
    isWeeklyReminderDue(new Date(), state.settings.customReminderWeekday, state.settings.customReminderTime) &&
    !hasSent(state, today, "customReminder")
  ) {
    await showCustomReminderNotification(state.settings.customReminderMessage, state.settings.language);
    markSent(state, today, "customReminder");
    await writeState(state);
  }
}

function hasSent(state: RtoState, today: string, kind: NotificationKind): boolean {
  return (state.notifications[today] ?? []).includes(kind);
}

function markSent(state: RtoState, today: string, kind: NotificationKind): void {
  state.notifications[today] = [...(state.notifications[today] ?? []), kind];
}

async function showRtoNotification(kind: RtoAlertScope, days: number, language: AppLanguage): Promise<void> {
  const text = getNotificationText(language);
  const scope = kind === "month" ? text.month : text.quarter;
  await chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL("icon128.png"),
    title: text.rtoReminderTitle,
    message: text.rtoReminderBody(scope, days)
  });
}

async function showMissingHolidayDataNotification(year: number, language: AppLanguage): Promise<void> {
  const text = getNotificationText(language);
  await chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL("icon128.png"),
    title: text.missingHolidayTitle,
    message: text.missingHolidayBody(year)
  });
}

async function showCustomReminderNotification(message: string, language: AppLanguage): Promise<void> {
  const text = getNotificationText(language);
  await chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL("icon128.png"),
    title: text.customReminderTitle,
    message: message.trim() || text.customReminderBody
  });
}
