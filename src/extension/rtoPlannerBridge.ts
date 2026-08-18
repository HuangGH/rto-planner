import {
  formatDate,
  getMillisecondsUntilNextMidnight,
  normalizeHolidayCalendar,
  type DayOverride,
  type RtoSettings,
  type RtoState
} from "../core/rto.js";
import { getNotificationText } from "./notification-text.js";
import { readState, writeState, isStateChange } from "./storage.js";

type StateListener = (state: RtoState) => void;
const listeners = new Set<StateListener>();

async function mutate(mutator: (state: RtoState) => void): Promise<RtoState> {
  const state = await readState();
  mutator(state);
  await writeState(state);
  const next = await readState();
  notifyListeners(next);
  return next;
}

function notifyListeners(state: RtoState): void {
  for (const listener of listeners) {
    listener(state);
  }
}

window.rtoPlannerEnvironment = "extension";

window.rtoPlanner = {
  getState: () => readState(),
  setDayOverride: (date: string, status: DayOverride) =>
    mutate((state) => {
      state.dayOverrides[date] = status;
    }),
  clearDayOverride: (date: string) =>
    mutate((state) => {
      delete state.dayOverrides[date];
    }),
  updateSettings: (settings: Partial<RtoSettings>) =>
    mutate((state) => {
      state.settings = { ...state.settings, ...settings };
    }),
  importHolidayCalendar: (calendar: unknown) =>
    mutate((state) => {
      const normalized = normalizeHolidayCalendar(calendar);
      if (!normalized) {
        throw new Error("Invalid holiday-cn JSON");
      }
      state.holidayCalendars[String(normalized.year)] = normalized;
    }),
  testNotification: async () => {
    const state = await readState();
    const text = getNotificationText(state.settings.language);
    await chrome.notifications.create({
      type: "basic",
      iconUrl: chrome.runtime.getURL("icon128.png"),
      title: text.testTitle,
      message: text.testBody
    });
    return true;
  },
  onStateChanged: (callback: StateListener) => {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },
  onTodayChanged: (callback: (today: string) => void) => {
    let timeout: number | undefined;

    function scheduleNext() {
      timeout = window.setTimeout(() => {
        callback(formatDate(new Date()));
        scheduleNext();
      }, getMillisecondsUntilNextMidnight(new Date()) + 1000);
    }

    scheduleNext();
    return () => {
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }
    };
  }
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && isStateChange(changes)) {
    void readState().then(notifyListeners);
  }
});
