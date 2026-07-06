import { app } from "electron";
import fs from "node:fs";
import path from "node:path";
import {
  defaultSettings,
  formatDate,
  isReminderTime,
  normalizeHolidayCalendar,
  type DayOverride,
  type HolidayCalendar,
  type NotificationKind,
  type RtoState
} from "../core/rto.js";

const validStatuses = new Set<DayOverride>(["WFH", "PTO"]);
const validNotifications = new Set<NotificationKind>(["month", "quarter", "holidayData"]);
const validAlertScopes = new Set(["month", "quarter"]);
const validLanguages = new Set(["zh", "en"]);

export function readState(): RtoState {
  const file = stateFile();
  const sourceFile = fs.existsSync(file) ? file : legacyStateFile();
  if (!fs.existsSync(sourceFile)) {
    return emptyState();
  }

  try {
    const state = normalizeState(JSON.parse(fs.readFileSync(sourceFile, "utf8")));
    if (sourceFile !== file) {
      writeState(state);
    }
    return state;
  } catch {
    backupCorruptFile(sourceFile);
    return emptyState();
  }
}

export function writeState(state: RtoState): void {
  const file = stateFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const normalized = normalizeState(state);
  normalized.notifications = pruneNotifications(normalized.notifications);
  // Write via temp file + rename so a crash mid-write cannot corrupt the only copy of user data.
  const tempFile = `${file}.tmp`;
  fs.writeFileSync(tempFile, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
  fs.renameSync(tempFile, file);
}

function backupCorruptFile(file: string): void {
  try {
    fs.copyFileSync(file, `${file}.corrupt`);
  } catch {
    // Best effort: never let the backup attempt itself crash state loading.
  }
}

function pruneNotifications(notifications: RtoState["notifications"]): RtoState["notifications"] {
  const today = formatDate(new Date());
  return Object.fromEntries(Object.entries(notifications).filter(([date]) => date === today));
}

export function stateFile(): string {
  return path.join(app.getPath("userData"), "rto-planner.json");
}

function legacyStateFile(): string {
  // ponytail: one rename fallback; delete after old RTO Tracker installs no longer matter.
  return path.join(path.dirname(app.getPath("userData")), "RTO Tracker", "rto-tracker.json");
}

function emptyState(): RtoState {
  return {
    settings: { ...defaultSettings },
    dayOverrides: {},
    notifications: {},
    holidayCalendars: {}
  };
}

function normalizeState(value: unknown): RtoState {
  if (!value || typeof value !== "object") {
    return emptyState();
  }

  const source = value as Partial<RtoState>;
  const settings = {
    ...defaultSettings,
    ...(typeof source.settings === "object" && source.settings ? source.settings : {})
  };

  settings.language = validLanguages.has(settings.language) ? settings.language : defaultSettings.language;
  settings.monthOfficeTargetEnabled = settings.monthOfficeTargetEnabled === true;
  settings.monthOfficeTarget = positiveInteger(settings.monthOfficeTarget, defaultSettings.monthOfficeTarget);
  settings.quarterOfficeTargetEnabled = settings.quarterOfficeTargetEnabled !== false;
  settings.quarterOfficeTarget = positiveInteger(settings.quarterOfficeTarget, defaultSettings.quarterOfficeTarget);
  settings.monthAlertThreshold = nonNegativeInteger(settings.monthAlertThreshold, defaultSettings.monthAlertThreshold);
  settings.quarterAlertThreshold = nonNegativeInteger(
    settings.quarterAlertThreshold,
    defaultSettings.quarterAlertThreshold
  );
  settings.alertScope = validAlertScopes.has(settings.alertScope) ? settings.alertScope : defaultSettings.alertScope;
  if (settings.alertScope === "month" && !settings.monthOfficeTargetEnabled && settings.quarterOfficeTargetEnabled) {
    settings.alertScope = "quarter";
  }
  if (settings.alertScope === "quarter" && !settings.quarterOfficeTargetEnabled && settings.monthOfficeTargetEnabled) {
    settings.alertScope = "month";
  }
  settings.dailyReminderTime = isReminderTime(settings.dailyReminderTime)
    ? settings.dailyReminderTime
    : defaultSettings.dailyReminderTime;
  settings.launchAtLogin = settings.launchAtLogin === true;
  settings.calendarFilters = normalizeCalendarFilters(settings.calendarFilters);
  settings.showMonthOfficeDaysOnHome = settings.showMonthOfficeDaysOnHome !== false;
  settings.showMonthProjectedOfficeDaysOnHome = settings.showMonthProjectedOfficeDaysOnHome !== false;
  settings.showMonthRemainingOfficeDaysOnHome = settings.showMonthRemainingOfficeDaysOnHome !== false;
  settings.showQuarterOfficeDaysOnHome = settings.showQuarterOfficeDaysOnHome !== false;
  settings.showQuarterProjectedOfficeDaysOnHome = settings.showQuarterProjectedOfficeDaysOnHome !== false;
  settings.showQuarterRemainingOfficeDaysOnHome = settings.showQuarterRemainingOfficeDaysOnHome !== false;
  settings.showQuarterFlexUsedOnHome = settings.showQuarterFlexUsedOnHome !== false;
  settings.showQuarterWfhDaysOnHome = settings.showQuarterWfhDaysOnHome !== false;
  settings.showQuarterPtoDaysOnHome = settings.showQuarterPtoDaysOnHome !== false;
  settings.showMonthWorkdaysOnHome = settings.showMonthWorkdaysOnHome !== false;
  settings.showQuarterWorkdaysOnHome = settings.showQuarterWorkdaysOnHome !== false;
  settings.showQuarterWfhPtoOnHome = settings.showQuarterWfhPtoOnHome !== false;
  settings.showMonthWfhPtoOnHome = settings.showMonthWfhPtoOnHome === true;
  settings.showYearWorkdaysOnHome = settings.showYearWorkdaysOnHome !== false;
  settings.showYearRemainingHolidaysOnHome = settings.showYearRemainingHolidaysOnHome !== false;

  return {
    settings,
    dayOverrides: normalizeOverrides(source.dayOverrides),
    notifications: normalizeNotifications(source.notifications),
    holidayCalendars: normalizeHolidayCalendars(source.holidayCalendars)
  };
}

function normalizeOverrides(value: unknown): RtoState["dayOverrides"] {
  if (!value || typeof value !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).filter(([date, status]) => isDateString(date) && validStatuses.has(status as DayOverride))
  ) as RtoState["dayOverrides"];
}

function normalizeNotifications(value: unknown): RtoState["notifications"] {
  if (!value || typeof value !== "object") {
    return {};
  }

  const entries = Object.entries(value)
    .filter(([date, kinds]) => isDateString(date) && Array.isArray(kinds))
    .map(
      ([date, kinds]) =>
        [date, [...new Set(kinds.filter((kind: unknown) => validNotifications.has(kind as NotificationKind)))]] as const
    )
    .filter(([, kinds]) => kinds.length > 0);

  return Object.fromEntries(entries) as RtoState["notifications"];
}

function normalizeHolidayCalendars(value: unknown): RtoState["holidayCalendars"] {
  if (!value || typeof value !== "object") {
    return {};
  }

  const entries = Object.values(value)
    .map((calendar) => normalizeHolidayCalendar(calendar))
    .filter((calendar): calendar is HolidayCalendar => Boolean(calendar))
    .map((calendar) => [String(calendar.year), calendar] as const);

  return Object.fromEntries(entries);
}

function normalizeCalendarFilters(value: unknown): RtoState["settings"]["calendarFilters"] {
  if (!value || typeof value !== "object") {
    return { ...defaultSettings.calendarFilters };
  }

  const filters = { ...defaultSettings.calendarFilters };
  for (const key of Object.keys(filters) as Array<keyof typeof filters>) {
    filters[key] = (value as Record<string, unknown>)[key] !== false;
  }
  filters.onlyMarked = (value as Record<string, unknown>).onlyMarked === true;
  return filters;
}

function isDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function positiveInteger(value: unknown, fallback: number): number {
  return Number.isInteger(value) && Number(value) > 0 ? Number(value) : fallback;
}

function nonNegativeInteger(value: unknown, fallback: number): number {
  return Number.isInteger(value) && Number(value) >= 0 ? Number(value) : fallback;
}
