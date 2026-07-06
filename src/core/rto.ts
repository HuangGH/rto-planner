import { holidayCn2026 } from "./holiday-cn-2026.js";

export type DayOverride = "WFH" | "PTO";
export type DayStatus = "Office" | "WFH" | "PTO" | "Rest" | "FutureWorkday";
export type OfficialDayKind = "Workday" | "Weekend" | "Holiday" | "Makeup";
export type RtoAlertScope = "month" | "quarter";
export type NotificationKind = RtoAlertScope | "holidayData";
export type CalendarFilterKey = keyof CalendarFilters;
export type AppLanguage = "zh" | "en";

export interface HolidayDay {
  name: string;
  date: string;
  isOffDay: boolean;
}

export interface HolidayCalendar {
  year: number;
  papers: string[];
  days: HolidayDay[];
}

export interface RtoSettings {
  language: AppLanguage;
  monthOfficeTargetEnabled: boolean;
  monthOfficeTarget: number;
  quarterOfficeTargetEnabled: boolean;
  quarterOfficeTarget: number;
  monthAlertThreshold: number;
  quarterAlertThreshold: number;
  alertScope: RtoAlertScope;
  dailyReminderTime: string;
  launchAtLogin: boolean;
  calendarFilters: CalendarFilters;
  showMonthOfficeDaysOnHome: boolean;
  showMonthProjectedOfficeDaysOnHome: boolean;
  showMonthRemainingOfficeDaysOnHome: boolean;
  showQuarterOfficeDaysOnHome: boolean;
  showQuarterProjectedOfficeDaysOnHome: boolean;
  showQuarterRemainingOfficeDaysOnHome: boolean;
  showQuarterFlexUsedOnHome: boolean;
  showQuarterWfhDaysOnHome: boolean;
  showQuarterPtoDaysOnHome: boolean;
  showMonthWorkdaysOnHome: boolean;
  showQuarterWorkdaysOnHome: boolean;
  showQuarterWfhPtoOnHome: boolean;
  showMonthWfhPtoOnHome: boolean;
  showYearWorkdaysOnHome: boolean;
  showYearRemainingHolidaysOnHome: boolean;
}

export interface CalendarFilters {
  workday: boolean;
  weekend: boolean;
  holiday: boolean;
  makeup: boolean;
  office: boolean;
  wfh: boolean;
  pto: boolean;
  onlyMarked: boolean;
}

export interface RtoState {
  settings: RtoSettings;
  dayOverrides: Record<string, DayOverride>;
  notifications: Record<string, NotificationKind[]>;
  holidayCalendars: Record<string, HolidayCalendar>;
}

export interface PeriodSummary {
  workdays: number;
  elapsedWorkdays: number;
  remainingWorkdays: number;
  wfhDays: number;
  ptoDays: number;
  flexUsedDays: number;
  plannedWfhDays: number;
  plannedPtoDays: number;
  officeDays: number;
  projectedOfficeDays: number;
  remainingOfficeDays: number;
  availableWfhPtoDays: number;
  isAtRisk: boolean;
}

export interface RtoSummary {
  today: string;
  quarter: PeriodSummary;
  month: PeriodSummary;
}

export interface RtoReminderStatus {
  scope: RtoAlertScope;
  days: number;
  isAtRisk: boolean;
}

export interface YearStats {
  workdays: number;
  remainingHolidayDays: number;
}

export const defaultSettings: RtoSettings = {
  language: "zh",
  monthOfficeTargetEnabled: false,
  monthOfficeTarget: 16,
  quarterOfficeTargetEnabled: true,
  quarterOfficeTarget: 48,
  monthAlertThreshold: 3,
  quarterAlertThreshold: 5,
  alertScope: "quarter",
  dailyReminderTime: "09:30",
  launchAtLogin: false,
  calendarFilters: {
    workday: true,
    weekend: true,
    holiday: true,
    makeup: true,
    office: true,
    wfh: true,
    pto: true,
    onlyMarked: false
  },
  showMonthOfficeDaysOnHome: true,
  showMonthProjectedOfficeDaysOnHome: true,
  showMonthRemainingOfficeDaysOnHome: true,
  showQuarterOfficeDaysOnHome: true,
  showQuarterProjectedOfficeDaysOnHome: true,
  showQuarterRemainingOfficeDaysOnHome: true,
  showQuarterFlexUsedOnHome: true,
  showQuarterWfhDaysOnHome: true,
  showQuarterPtoDaysOnHome: true,
  showMonthWorkdaysOnHome: true,
  showQuarterWorkdaysOnHome: true,
  showQuarterWfhPtoOnHome: true,
  showMonthWfhPtoOnHome: false,
  showYearWorkdaysOnHome: true,
  showYearRemainingHolidaysOnHome: true
};

export const defaultState: RtoState = {
  settings: defaultSettings,
  dayOverrides: {},
  notifications: {},
  holidayCalendars: {}
};

export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isChinaWorkday(date: string, calendar: HolidayCalendar): boolean {
  const override = getHolidayInfo(date, calendar);
  if (override) {
    return !override.isOffDay;
  }

  return isWeekday(date);
}

export function getHolidayInfo(date: string, calendar: HolidayCalendar): HolidayDay | undefined {
  return calendar.days.find((day) => day.date === date);
}

export function getOfficialDayKind(date: string, calendar: HolidayCalendar): OfficialDayKind {
  const holiday = getHolidayInfo(date, calendar);
  if (holiday) {
    return holiday.isOffDay ? "Holiday" : "Makeup";
  }

  return isWeekday(date) ? "Workday" : "Weekend";
}

export function getHolidayCalendar(year: number, state?: Pick<RtoState, "holidayCalendars">): HolidayCalendar | undefined {
  return state?.holidayCalendars[String(year)] ?? (year === holidayCn2026.year ? holidayCn2026 : undefined);
}

export function createFallbackHolidayCalendar(year: number): HolidayCalendar {
  return { year, papers: [], days: [] };
}

export function getYearStats(today: string, calendar: HolidayCalendar): YearStats {
  const year = Number(today.slice(0, 4));
  const workdays = getWorkdaysInRange(`${year}-01-01`, `${year}-12-31`, calendar).length;
  const remainingHolidayDays = calendar.days.filter((day) => day.isOffDay && day.date >= today).length;
  return { workdays, remainingHolidayDays };
}

export function getDueRtoNotification(summary: RtoSummary, settings: RtoSettings): RtoAlertScope | undefined {
  const scope = settings.alertScope;
  if ((scope === "month" && !settings.monthOfficeTargetEnabled) || (scope === "quarter" && !settings.quarterOfficeTargetEnabled)) {
    return undefined;
  }

  const threshold = scope === "month" ? settings.monthAlertThreshold : settings.quarterAlertThreshold;
  return summary[scope].availableWfhPtoDays <= threshold ? scope : undefined;
}

export function getRtoReminderStatus(summary: RtoSummary, settings: RtoSettings): RtoReminderStatus | undefined {
  const scope = getDueRtoNotification(summary, settings);
  return scope ? { scope, days: summary[scope].availableWfhPtoDays, isAtRisk: summary[scope].isAtRisk } : undefined;
}

export function isCurrentRtoPeriod(scope: RtoAlertScope, today: string, periodDate: string): boolean {
  if (scope === "month") {
    return getMonthRange(today).start === getMonthRange(periodDate).start;
  }

  return getQuarterRange(today).start === getQuarterRange(periodDate).start;
}

export function isReminderTimeDue(now: Date, reminderTime: string): boolean {
  const [hour, minute] = parseReminderTime(reminderTime);
  return now.getHours() * 60 + now.getMinutes() >= hour * 60 + minute;
}

export function getMillisecondsUntilNextReminder(now: Date, reminderTime: string): number {
  const [hour, minute] = parseReminderTime(reminderTime);
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }
  return next.getTime() - now.getTime();
}

export function getMillisecondsUntilNextMidnight(now: Date): number {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next.getTime() - now.getTime();
}

export function isReminderTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isDayFilteredOut(
  status: DayStatus,
  kind: OfficialDayKind,
  filters: CalendarFilters
): boolean {
  if (filters.onlyMarked && status !== "WFH" && status !== "PTO") {
    return true;
  }

  const layers: CalendarFilterKey[] = [officialFilterKey(kind)];
  if (status === "Office") {
    layers.push("office");
  }
  if (status === "WFH") {
    layers.push("wfh");
  }
  if (status === "PTO") {
    layers.push("pto");
  }

  return !layers.some((layer) => filters[layer]);
}

export function normalizeHolidayCalendar(value: unknown): HolidayCalendar | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const source = value as Partial<HolidayCalendar>;
  if (!Number.isInteger(source.year) || !Array.isArray(source.papers) || !Array.isArray(source.days)) {
    return undefined;
  }

  if (!source.papers.every((paper) => typeof paper === "string")) {
    return undefined;
  }

  if (!source.days.every(isHolidayDay)) {
    return undefined;
  }

  return {
    year: Number(source.year),
    papers: source.papers,
    days: source.days
  };
}

export function getDayStatus(
  date: string,
  today: string,
  overrides: RtoState["dayOverrides"],
  calendar: HolidayCalendar
): DayStatus {
  if (!isChinaWorkday(date, calendar)) {
    return "Rest";
  }

  const override = overrides[date];
  if (override) {
    return override;
  }

  return date <= today ? "Office" : "FutureWorkday";
}

export function buildRtoSummary(
  today: string,
  state: RtoState,
  calendar: HolidayCalendar,
  periodDate = today
): RtoSummary {
  const quarter = getQuarterRange(periodDate);
  const month = getMonthRange(periodDate);
  const quarterWorkdays = getWorkdaysInRange(quarter.start, quarter.end, calendar);
  const monthWorkdays = getWorkdaysInRange(month.start, month.end, calendar);

  const quarterElapsed = quarterWorkdays.filter((date) => date <= today);
  const monthElapsed = monthWorkdays.filter((date) => date <= today);
  const quarterRemaining = quarterWorkdays.filter((date) => date > today);
  const monthRemaining = monthWorkdays.filter((date) => date > today);

  const quarterWfhDays = countOverrides(quarterElapsed, state.dayOverrides, "WFH");
  const quarterPtoDays = countOverrides(quarterElapsed, state.dayOverrides, "PTO");
  const monthWfhDays = countOverrides(monthElapsed, state.dayOverrides, "WFH");
  const monthPtoDays = countOverrides(monthElapsed, state.dayOverrides, "PTO");
  const quarterPlannedWfhDays = countOverrides(quarterWorkdays, state.dayOverrides, "WFH");
  const quarterPlannedPtoDays = countOverrides(quarterWorkdays, state.dayOverrides, "PTO");
  const monthPlannedWfhDays = countOverrides(monthWorkdays, state.dayOverrides, "WFH");
  const monthPlannedPtoDays = countOverrides(monthWorkdays, state.dayOverrides, "PTO");
  const quarterProjectedOfficeDays =
    quarterWorkdays.length -
    quarterPlannedWfhDays -
    quarterPlannedPtoDays;
  const monthProjectedOfficeDays =
    monthWorkdays.length -
    monthPlannedWfhDays -
    monthPlannedPtoDays;
  const quarterReservedWfhPtoDays =
    countOverrides(quarterRemaining, state.dayOverrides, "WFH") +
    countOverrides(quarterRemaining, state.dayOverrides, "PTO");
  const monthReservedWfhPtoDays =
    countOverrides(monthRemaining, state.dayOverrides, "WFH") + countOverrides(monthRemaining, state.dayOverrides, "PTO");
  const quarterOfficeDays = Math.max(quarterElapsed.length - quarterWfhDays - quarterPtoDays, 0);
  const monthOfficeDays = Math.max(monthElapsed.length - monthWfhDays - monthPtoDays, 0);
  const quarterRemainingOfficeDays = state.settings.quarterOfficeTargetEnabled
    ? Math.max(state.settings.quarterOfficeTarget - quarterOfficeDays, 0)
    : 0;
  const monthRemainingOfficeDays = state.settings.monthOfficeTargetEnabled
    ? Math.max(state.settings.monthOfficeTarget - monthOfficeDays, 0)
    : 0;
  const quarterAvailableWfhPtoDays =
    quarterRemaining.length - quarterReservedWfhPtoDays - quarterRemainingOfficeDays;
  const monthAvailableBeforeQuarterCap =
    monthRemaining.length - monthReservedWfhPtoDays - monthRemainingOfficeDays;
  const monthAvailableWfhPtoDays = Math.min(
    monthAvailableBeforeQuarterCap,
    state.settings.quarterOfficeTargetEnabled ? quarterAvailableWfhPtoDays : monthAvailableBeforeQuarterCap
  );

  return {
    today,
    quarter: {
      workdays: quarterWorkdays.length,
      elapsedWorkdays: quarterElapsed.length,
      remainingWorkdays: quarterRemaining.length,
      wfhDays: quarterWfhDays,
      ptoDays: quarterPtoDays,
      flexUsedDays: quarterWfhDays + quarterPtoDays,
      plannedWfhDays: quarterPlannedWfhDays,
      plannedPtoDays: quarterPlannedPtoDays,
      officeDays: quarterOfficeDays,
      projectedOfficeDays: quarterProjectedOfficeDays,
      remainingOfficeDays: quarterRemainingOfficeDays,
      availableWfhPtoDays: quarterAvailableWfhPtoDays,
      isAtRisk: quarterAvailableWfhPtoDays < 0
    },
    month: {
      workdays: monthWorkdays.length,
      elapsedWorkdays: monthElapsed.length,
      remainingWorkdays: monthRemaining.length,
      wfhDays: monthWfhDays,
      ptoDays: monthPtoDays,
      flexUsedDays: monthWfhDays + monthPtoDays,
      plannedWfhDays: monthPlannedWfhDays,
      plannedPtoDays: monthPlannedPtoDays,
      officeDays: monthOfficeDays,
      projectedOfficeDays: monthProjectedOfficeDays,
      remainingOfficeDays: monthRemainingOfficeDays,
      availableWfhPtoDays: monthAvailableWfhPtoDays,
      isAtRisk: monthAvailableWfhPtoDays < 0
    }
  };
}

export function getMonthDates(date: string): string[] {
  const { start, end } = getMonthRange(date);
  return eachDate(start, end);
}

function countOverrides(dates: string[], overrides: RtoState["dayOverrides"], status: DayOverride): number {
  return dates.filter((date) => overrides[date] === status).length;
}

function countStatus(
  dates: string[],
  today: string,
  overrides: RtoState["dayOverrides"],
  calendar: HolidayCalendar,
  status: DayStatus
): number {
  return dates.filter((date) => getDayStatus(date, today, overrides, calendar) === status).length;
}

function getWorkdaysInRange(start: string, end: string, calendar: HolidayCalendar): string[] {
  return eachDate(start, end).filter((date) => isChinaWorkday(date, calendar));
}

function getQuarterRange(date: string): { start: string; end: string } {
  const local = toLocalDate(date);
  const quarterStartMonth = Math.floor(local.getMonth() / 3) * 3;
  return {
    start: formatDate(new Date(local.getFullYear(), quarterStartMonth, 1)),
    end: formatDate(new Date(local.getFullYear(), quarterStartMonth + 3, 0))
  };
}

function getMonthRange(date: string): { start: string; end: string } {
  const local = toLocalDate(date);
  return {
    start: formatDate(new Date(local.getFullYear(), local.getMonth(), 1)),
    end: formatDate(new Date(local.getFullYear(), local.getMonth() + 1, 0))
  };
}

function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  const cursor = toLocalDate(start);
  const final = toLocalDate(end);

  while (cursor <= final) {
    dates.push(formatDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}

function toLocalDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isWeekday(date: string): boolean {
  const weekday = toLocalDate(date).getDay();
  return weekday >= 1 && weekday <= 5;
}

function officialFilterKey(kind: OfficialDayKind): CalendarFilterKey {
  switch (kind) {
    case "Workday":
      return "workday";
    case "Weekend":
      return "weekend";
    case "Holiday":
      return "holiday";
    case "Makeup":
      return "makeup";
  }
}

function isHolidayDay(value: unknown): value is HolidayDay {
  if (!value || typeof value !== "object") {
    return false;
  }

  const day = value as Partial<HolidayDay>;
  return typeof day.name === "string" && typeof day.date === "string" && isDateString(day.date) && typeof day.isOffDay === "boolean";
}

function isDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseReminderTime(value: string): [number, number] {
  const reminderTime = isReminderTime(value) ? value : defaultSettings.dailyReminderTime;
  const [hour, minute] = reminderTime.split(":").map(Number);
  return [hour, minute];
}
