import { app, BrowserWindow, ipcMain, Menu, nativeImage, Notification, powerMonitor, shell, Tray, type MenuItemConstructorOptions } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildRtoSummary,
  createFallbackHolidayCalendar,
  formatDate,
  getDueRtoNotification,
  getHolidayCalendar,
  getMillisecondsUntilNextMidnight,
  getMillisecondsUntilNextReminder,
  getMillisecondsUntilNextWeeklyReminder,
  isReminderTimeDue,
  isWeeklyReminderDue,
  normalizeHolidayCalendar,
  type AppLanguage,
  type DayOverride,
  type RtoAlertScope,
  type RtoSettings,
  type RtoState
} from "../core/rto.js";
import { readState, writeState } from "./storage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repositoryUrl = "https://github.com/HuangGH/rto-planner";
let mainWindow: BrowserWindow | undefined;
let tray: Tray | undefined;
let dailyReminderTimer: NodeJS.Timeout | undefined;
let midnightRefreshTimer: NodeJS.Timeout | undefined;
let customReminderTimer: NodeJS.Timeout | undefined;
let isQuitting = false;

app.setName("RTO Planner");
app.setAppUserModelId("com.hermanhuang.rto-planner");

app.whenReady().then(() => {
  applyLaunchAtLogin(readState().settings.launchAtLogin);
  registerIpc();
  createAppMenu();
  createWindow();
  createTray();
  checkNotifications("startup");
  scheduleDailyReminder();
  scheduleMidnightRefresh();
  checkCustomReminder();
  scheduleCustomReminder();
  powerMonitor.on("resume", () => {
    refreshToday();
    scheduleDailyReminder();
    scheduleMidnightRefresh();
    checkNotifications("startup");
    checkCustomReminder();
    scheduleCustomReminder();
  });
});

function createAppMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: "File", submenu: [{ role: "quit" }] },
      {
        label: "Edit",
        submenu: [
          { role: "undo" },
          { role: "redo" },
          { type: "separator" },
          { role: "cut" },
          { role: "copy" },
          { role: "paste" },
          { role: "selectAll" }
        ]
      },
      {
        label: "View",
        submenu: [
          { role: "reload" },
          { role: "forceReload" },
          { role: "toggleDevTools" },
          { type: "separator" },
          { role: "resetZoom" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { type: "separator" },
          { role: "togglefullscreen" }
        ]
      },
      { role: "windowMenu" },
      {
        label: "Help",
        submenu: [{ label: "GitHub Repository", click: () => shell.openExternal(repositoryUrl) }]
      }
    ])
  );
}

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("activate", () => {
  showWindow();
});

app.on("window-all-closed", () => {
  if (process.platform === "darwin") {
    return;
  }
});

function createWindow(): void {
  const icon = getAppIconPath();
  mainWindow = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 920,
    minHeight: 620,
    icon,
    show: false,
    title: "RTO Planner",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.on("ready-to-show", () => mainWindow?.show());
  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

function createTray(): void {
  tray = new Tray(createAppIcon());
  tray.setToolTip("RTO Planner");
  tray.on("click", showWindow);
  refreshTrayMenu();
}

function refreshTrayMenu(): void {
  if (!tray) {
    return;
  }

  const today = formatDate(new Date());
  const state = readState();
  const text = getDesktopText(state.settings.language);
  const year = Number(today.slice(0, 4));
  const calendar = getHolidayCalendar(year, state) ?? createFallbackHolidayCalendar(year);
  const summary = buildRtoSummary(today, state, calendar);
  const statusItems = trayStatusItems(summary, state.settings, text);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: text.open, click: showWindow },
      ...statusItems,
      { type: "separator" },
      // Resolve "today" at click time: the tray menu can outlive the day it was built on.
      { label: text.markWfh, click: () => setOverride(formatDate(new Date()), "WFH") },
      { label: text.markPto, click: () => setOverride(formatDate(new Date()), "PTO") },
      { label: text.clearToday, click: () => clearOverride(formatDate(new Date())) },
      { type: "separator" },
      { label: text.quit, click: () => app.quit() }
    ])
  );
}

function trayStatusItems(
  summary: ReturnType<typeof buildRtoSummary>,
  settings: RtoSettings,
  text: ReturnType<typeof getDesktopText>
): MenuItemConstructorOptions[] {
  const items: MenuItemConstructorOptions[] = [];
  if (settings.quarterOfficeTargetEnabled) {
    items.push({
      enabled: false,
      label: text.trayProgress(
        text.quarter,
        summary.quarter.officeDays,
        settings.quarterOfficeTarget,
        summary.quarter.remainingOfficeDays,
        summary.quarter.availableWfhPtoDays,
        summary.quarter.projectedOfficeDays
      )
    });
  }
  if (settings.monthOfficeTargetEnabled) {
    items.push({
      enabled: false,
      label: text.trayProgress(
        text.month,
        summary.month.officeDays,
        settings.monthOfficeTarget,
        summary.month.remainingOfficeDays,
        summary.month.availableWfhPtoDays
      )
    });
  }
  return items.length > 0 ? [{ type: "separator" }, ...items] : [];
}

function registerIpc(): void {
  ipcMain.handle("state:get", () => readState());
  ipcMain.handle("state:set-day-override", (_event, date: string, status: DayOverride) => setOverride(date, status));
  ipcMain.handle("state:clear-day-override", (_event, date: string) => clearOverride(date));
  ipcMain.handle("state:update-settings", (_event, settings: Partial<RtoSettings>) => updateSettings(settings));
  ipcMain.handle("state:import-holiday-calendar", (_event, calendar: unknown) => importHolidayCalendar(calendar));
  ipcMain.handle("notification:test", () => showTestNotification());
}

function setOverride(date: string, status: DayOverride): RtoState {
  const state = readState();
  state.dayOverrides[date] = status;
  return saveAndNotify(state);
}

function clearOverride(date: string): RtoState {
  const state = readState();
  delete state.dayOverrides[date];
  return saveAndNotify(state);
}

function updateSettings(settings: Partial<RtoSettings>): RtoState {
  const state = readState();
  state.settings = { ...state.settings, ...settings };
  applyLaunchAtLogin(state.settings.launchAtLogin);
  const nextState = saveAndNotify(state);
  scheduleDailyReminder();
  scheduleCustomReminder();
  return nextState;
}

function importHolidayCalendar(value: unknown): RtoState {
  const calendar = normalizeHolidayCalendar(value);
  if (!calendar) {
    throw new Error("Invalid holiday-cn JSON");
  }

  const state = readState();
  state.holidayCalendars[String(calendar.year)] = calendar;
  return saveAndNotify(state);
}

function saveAndNotify(state: RtoState): RtoState {
  writeState(state);
  broadcastState(state);
  refreshTrayMenu();
  checkNotifications("change");
  return readState();
}

function broadcastState(state: RtoState): void {
  mainWindow?.webContents.send("state:changed", state);
}

function showWindow(): void {
  if (!mainWindow) {
    createWindow();
  }

  mainWindow?.show();
  mainWindow?.focus();
}

function checkNotifications(trigger: "startup" | "change" | "daily"): void {
  const today = formatDate(new Date());
  const state = readState();
  const year = Number(today.slice(0, 4));
  const calendar = getHolidayCalendar(year, state);
  const alreadySent = new Set(state.notifications[today] ?? []);
  if (!calendar) {
    if (!alreadySent.has("holidayData")) {
      showMissingHolidayDataNotification(year);
      state.notifications[today] = [...alreadySent, "holidayData"];
      writeState(state);
      broadcastState(state);
    }
    return;
  }

  if (trigger === "startup" && !isReminderTimeDue(new Date(), state.settings.dailyReminderTime)) {
    return;
  }

  const summary = buildRtoSummary(today, state, calendar);
  const kind = getDueRtoNotification(summary, state.settings);
  if (!kind || alreadySent.has(kind)) {
    return;
  }

  showNotification(kind, summary[kind].availableWfhPtoDays, state.settings.language);
  state.notifications[today] = [...alreadySent, kind];
  writeState(state);
  broadcastState(state);
}

function showNotification(kind: RtoAlertScope, days: number, language: AppLanguage): void {
  if (!Notification.isSupported()) {
    return;
  }

  const text = getDesktopText(language);
  const scope = kind === "month" ? text.month : text.quarter;
  new Notification({
    title: text.rtoReminderTitle,
    body: text.rtoReminderBody(scope, days)
  }).show();
}

function showMissingHolidayDataNotification(year: number): void {
  if (!Notification.isSupported()) {
    return;
  }

  const text = getDesktopText(readState().settings.language);
  new Notification({
    title: text.missingHolidayTitle,
    body: text.missingHolidayBody(year)
  }).show();
}

function checkCustomReminder(): void {
  const now = new Date();
  const today = formatDate(now);
  const state = readState();
  if (
    !state.settings.customReminderEnabled ||
    !isWeeklyReminderDue(now, state.settings.customReminderWeekday, state.settings.customReminderTime)
  ) {
    return;
  }

  const alreadySent = new Set(state.notifications[today] ?? []);
  if (alreadySent.has("customReminder")) {
    return;
  }

  showCustomReminderNotification(state.settings.customReminderMessage, state.settings.language);
  state.notifications[today] = [...alreadySent, "customReminder"];
  writeState(state);
  broadcastState(state);
}

function showCustomReminderNotification(message: string, language: AppLanguage): void {
  if (!Notification.isSupported()) {
    return;
  }

  const text = getDesktopText(language);
  new Notification({
    title: text.customReminderTitle,
    body: message.trim() || text.customReminderBody
  }).show();
}

function showTestNotification(): boolean {
  if (!Notification.isSupported()) {
    return false;
  }

  const text = getDesktopText(readState().settings.language);
  new Notification({
    title: text.testTitle,
    body: text.testBody
  }).show();
  return true;
}

function applyLaunchAtLogin(openAtLogin: boolean): void {
  app.setLoginItemSettings({ openAtLogin });
}

function refreshToday(): void {
  refreshTrayMenu();
  mainWindow?.webContents.send("today:changed", formatDate(new Date()));
}

function scheduleMidnightRefresh(): void {
  if (midnightRefreshTimer) {
    clearTimeout(midnightRefreshTimer);
  }

  // +1s so an early-firing timer still lands past midnight; refreshToday is idempotent either way.
  const delay = getMillisecondsUntilNextMidnight(new Date()) + 1000;
  midnightRefreshTimer = setTimeout(() => {
    refreshToday();
    scheduleMidnightRefresh();
  }, delay);
}

function scheduleDailyReminder(): void {
  if (dailyReminderTimer) {
    clearTimeout(dailyReminderTimer);
  }

  const delay = getMillisecondsUntilNextReminder(new Date(), readState().settings.dailyReminderTime);
  dailyReminderTimer = setTimeout(() => {
    checkNotifications("daily");
    scheduleDailyReminder();
  }, delay);
}

function scheduleCustomReminder(): void {
  if (customReminderTimer) {
    clearTimeout(customReminderTimer);
  }

  const state = readState();
  if (!state.settings.customReminderEnabled) {
    return;
  }

  const delay = getMillisecondsUntilNextWeeklyReminder(
    new Date(),
    state.settings.customReminderWeekday,
    state.settings.customReminderTime
  );
  customReminderTimer = setTimeout(() => {
    checkCustomReminder();
    scheduleCustomReminder();
  }, delay);
}

function createAppIcon(): Electron.NativeImage {
  return nativeImage.createFromPath(getAppIconPath());
}

function getAppIconPath(): string {
  const fileName = process.platform === "win32" ? "icon.ico" : "icon.png";
  if (app.isPackaged) {
    return path.join(process.resourcesPath, fileName);
  }

  return path.join(__dirname, "../../build", fileName);
}

function getDesktopText(language: AppLanguage) {
  return language === "en"
    ? {
        open: "Open RTO Planner",
        markWfh: "Mark today as WFH",
        markPto: "Mark today as PTO",
        clearToday: "Clear today's mark",
        quit: "Quit",
        month: "This month",
        quarter: "This quarter",
        trayProgress: (
          scope: string,
          office: number,
          target: number,
          remaining: number,
          allowance: number,
          projected?: number
        ) =>
          `${scope}: Office ${office}/${target} · Remaining ${remaining} · Flex ${allowance}${
            projected === undefined ? "" : ` · Projected RTO ${projected}`
          }`,
        rtoReminderTitle: "RTO Reminder",
        rtoReminderBody: (scope: string, days: number) =>
          `${scope} flexible allowance is ${days} days. Please prioritize office days next.`,
        missingHolidayTitle: "Missing Holiday Data",
        missingHolidayBody: (year: number) =>
          `${year} holiday data has not been imported. The app will estimate by normal weekdays, so make-up workdays and holidays may be inaccurate.`,
        customReminderTitle: "Custom Reminder",
        customReminderBody: "You may be working remotely today. Remember to check your RTO plan.",
        testTitle: "RTO Planner Test Notification",
        testBody: "If you can see this notification, RTO and holiday data reminders are working."
      }
    : {
        open: "打开 RTO Planner",
        markWfh: "今天标记为远程办公",
        markPto: "今天标记为请假",
        clearToday: "清除今天标记",
        quit: "退出",
        month: "本月",
        quarter: "本季度",
        trayProgress: (
          scope: string,
          office: number,
          target: number,
          remaining: number,
          allowance: number,
          projected?: number
        ) =>
          `${scope}：到岗 ${office}/${target} · 还差 ${remaining} · 弹性余量 ${allowance}${
            projected === undefined ? "" : ` · 预计RTO ${projected}`
          }`,
        rtoReminderTitle: "RTO 提醒",
        rtoReminderBody: (scope: string, days: number) => `${scope}弹性余量 ${days} 天，后续请优先安排到岗。`,
        missingHolidayTitle: "缺少节假日数据",
        missingHolidayBody: (year: number) =>
          `未导入 ${year} 年节假日数据，当前会按普通周一到周五估算，调休和法定假日可能不准。`,
        customReminderTitle: "自定义提醒",
        customReminderBody: "今天可能需要远程办公，记得检查 RTO 安排。",
        testTitle: "RTO Planner 测试通知",
        testBody: "如果你看到这条通知，RTO 提醒和节假日数据提醒都可以正常弹出。"
      };
}
