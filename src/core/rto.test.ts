import { describe, expect, test } from "vitest";
import {
  buildRtoSummary,
  createFallbackHolidayCalendar,
  defaultSettings,
  getDueRtoNotification,
  getDayStatus,
  getHolidayCalendar,
  getHolidayInfo,
  getMillisecondsUntilNextMidnight,
  getMillisecondsUntilNextWeeklyReminder,
  getOfficialDayKind,
  getRtoReminderStatus,
  getYearStats,
  isChinaWorkday,
  isCurrentRtoPeriod,
  isDayFilteredOut,
  isReminderTimeDue,
  isReminderWeekday,
  isWeeklyReminderDue,
  normalizeHolidayCalendar,
  type HolidayCalendar,
  type RtoState
} from "./rto.js";

const calendar: HolidayCalendar = {
  year: 2026,
  papers: ["https://example.test/paper"],
  days: [
    { name: "new year", date: "2026-01-01", isOffDay: true },
    { name: "new year", date: "2026-01-02", isOffDay: true },
    { name: "makeup", date: "2026-01-04", isOffDay: false },
    { name: "holiday", date: "2026-01-05", isOffDay: true }
  ]
};

const state = (overrides: RtoState["dayOverrides"] = {}, quarterOfficeTarget = 48): RtoState => ({
  settings: {
    ...defaultSettings,
    quarterOfficeTarget
  },
  dayOverrides: overrides,
  notifications: {},
  holidayCalendars: {}
});

describe("holiday-cn workday rules", () => {
  test("treats makeup weekend days as workdays", () => {
    expect(isChinaWorkday("2026-01-04", calendar)).toBe(true);
  });

  test("treats official weekday holidays as rest days", () => {
    expect(isChinaWorkday("2026-01-05", calendar)).toBe(false);
  });

  test("falls back to Monday through Friday for unlisted dates", () => {
    expect(isChinaWorkday("2026-01-06", calendar)).toBe(true);
    expect(isChinaWorkday("2026-01-10", calendar)).toBe(false);
  });

  test("loads bundled 2026 holiday-cn data", () => {
    const bundled = getHolidayCalendar(2026);

    expect(bundled?.year).toBe(2026);
    expect(bundled?.papers[0]).toContain("gov.cn");
    expect(isChinaWorkday("2026-01-04", bundled!)).toBe(true);
    expect(isChinaWorkday("2026-01-01", bundled!)).toBe(false);
  });

  test("loads imported holiday-cn data from state", () => {
    const imported: HolidayCalendar = {
      year: 2027,
      papers: ["https://example.test/2027"],
      days: [{ name: "holiday", date: "2027-01-01", isOffDay: true }]
    };

    expect(getHolidayCalendar(2027, { holidayCalendars: { "2027": imported } })).toBe(imported);
  });

  test("fallback calendar uses normal weekdays without official holiday data", () => {
    const fallback = createFallbackHolidayCalendar(2027);

    expect(fallback.days).toEqual([]);
    expect(isChinaWorkday("2027-01-01", fallback)).toBe(true);
    expect(isChinaWorkday("2027-01-02", fallback)).toBe(false);
  });

  test("validates holiday-cn import shape", () => {
    expect(normalizeHolidayCalendar(calendar)).toEqual(calendar);
    expect(normalizeHolidayCalendar({ year: 2027, papers: [], days: [{ date: "bad" }] })).toBeUndefined();
  });

  test("returns holiday-cn day metadata for labeled holidays and makeup days", () => {
    expect(getHolidayInfo("2026-01-01", calendar)).toEqual({
      name: "new year",
      date: "2026-01-01",
      isOffDay: true
    });
    expect(getHolidayInfo("2026-01-04", calendar)).toEqual({
      name: "makeup",
      date: "2026-01-04",
      isOffDay: false
    });
    expect(getHolidayInfo("2026-01-06", calendar)).toBeUndefined();
  });

  test("classifies official day kinds for UI color coding", () => {
    expect(getOfficialDayKind("2026-01-06", calendar)).toBe("Workday");
    expect(getOfficialDayKind("2026-01-10", calendar)).toBe("Weekend");
    expect(getOfficialDayKind("2026-01-05", calendar)).toBe("Holiday");
    expect(getOfficialDayKind("2026-01-04", calendar)).toBe("Makeup");
  });

  test("filters makeup independently from normal workdays", () => {
    const filters = { ...defaultSettings.calendarFilters, workday: false, makeup: true };

    expect(isDayFilteredOut("FutureWorkday", "Makeup", filters)).toBe(false);
    expect(isDayFilteredOut("FutureWorkday", "Workday", filters)).toBe(true);
  });
});

describe("default day status", () => {
  test("counts past unmarked workdays as Office", () => {
    expect(getDayStatus("2026-01-06", "2026-01-08", {}, calendar)).toBe("Office");
  });

  test("does not count future workdays as Office yet", () => {
    expect(getDayStatus("2026-01-09", "2026-01-08", {}, calendar)).toBe("FutureWorkday");
  });

  test("uses WFH and PTO overrides for workdays", () => {
    expect(getDayStatus("2026-01-06", "2026-01-08", { "2026-01-06": "WFH" }, calendar)).toBe("WFH");
    expect(getDayStatus("2026-01-07", "2026-01-08", { "2026-01-07": "PTO" }, calendar)).toBe("PTO");
  });
});

describe("RTO quota math", () => {
  test("calculates remaining quarter and month WFH/PTO capacity", () => {
    const summary = buildRtoSummary("2026-01-08", state(), calendar);

    expect(summary.quarter.officeDays).toBe(4);
    expect(summary.quarter.remainingOfficeDays).toBe(44);
    expect(summary.quarter.availableWfhPtoDays).toBe(14);
    expect(summary.month.availableWfhPtoDays).toBe(14);
  });

  test("can summarize a selected future quarter without counting future office days", () => {
    const summary = buildRtoSummary("2026-01-08", state(), calendar, "2026-04-01");

    expect(summary.quarter.workdays).toBeGreaterThan(0);
    expect(summary.quarter.elapsedWorkdays).toBe(0);
    expect(summary.quarter.officeDays).toBe(0);
    expect(summary.quarter.remainingOfficeDays).toBe(48);
    expect(summary.quarter.remainingWorkdays).toBe(summary.quarter.workdays);
  });

  test("WFH and PTO subtract from office days", () => {
    const summary = buildRtoSummary(
      "2026-01-08",
      state({ "2026-01-06": "WFH", "2026-01-07": "PTO" }),
      calendar
    );

    expect(summary.quarter.officeDays).toBe(2);
    expect(summary.quarter.remainingOfficeDays).toBe(46);
    expect(summary.quarter.availableWfhPtoDays).toBe(12);
  });

  test("future WFH and PTO reservations subtract from remaining capacity", () => {
    const summary = buildRtoSummary(
      "2026-01-08",
      state({ "2026-01-09": "WFH", "2026-01-12": "PTO" }),
      calendar
    );

    expect(summary.quarter.officeDays).toBe(4);
    expect(summary.quarter.availableWfhPtoDays).toBe(12);
    expect(summary.month.availableWfhPtoDays).toBe(12);
    expect(summary.quarter.flexUsedDays).toBe(0);
    expect(summary.quarter.plannedWfhDays).toBe(1);
    expect(summary.quarter.plannedPtoDays).toBe(1);
  });

  test("projects office days from unmarked workdays in the selected period", () => {
    const summary = buildRtoSummary(
      "2026-01-08",
      state({ "2026-01-09": "WFH", "2026-01-12": "PTO" }),
      calendar
    );

    expect(summary.month.projectedOfficeDays).toBe(18);
    expect(summary.quarter.projectedOfficeDays).toBe(60);
  });

  test("month capacity is capped by quarter capacity", () => {
    const summary = buildRtoSummary("2026-01-08", state({}, 60), calendar);

    expect(summary.quarter.availableWfhPtoDays).toBe(2);
    expect(summary.month.availableWfhPtoDays).toBe(2);
  });

  test("negative WFH/PTO capacity is a risk", () => {
    const impossible = buildRtoSummary("2026-01-08", state({}, 70), calendar);

    expect(impossible.quarter.availableWfhPtoDays).toBeLessThan(0);
    expect(impossible.quarter.isAtRisk).toBe(true);
  });

  test("can use a monthly target without a quarterly target", () => {
    const summary = buildRtoSummary(
      "2026-01-08",
      {
        ...state(),
        settings: {
          ...defaultSettings,
          monthOfficeTargetEnabled: true,
          monthOfficeTarget: 10,
          quarterOfficeTargetEnabled: false
        }
      },
      calendar
    );

    expect(summary.month.officeDays).toBe(4);
    expect(summary.month.remainingOfficeDays).toBe(6);
    expect(summary.quarter.remainingOfficeDays).toBe(0);
    expect(summary.month.availableWfhPtoDays).toBe(10);
  });
});

describe("RTO notifications", () => {
  test("uses only the selected alert scope", () => {
    const summary = buildRtoSummary("2026-01-08", {
      ...state({}, 60),
      settings: {
        ...defaultSettings,
        alertScope: "month",
        monthAlertThreshold: 3,
        quarterAlertThreshold: 99,
        quarterOfficeTarget: 60
      }
    }, calendar);

    expect(
      getDueRtoNotification(summary, {
        ...defaultSettings,
        alertScope: "month",
        monthOfficeTargetEnabled: true,
        monthAlertThreshold: 3,
        quarterAlertThreshold: 99
      })
    ).toBe("month");

    expect(
      getDueRtoNotification(summary, {
        ...defaultSettings,
        alertScope: "quarter",
        monthAlertThreshold: 99,
        quarterAlertThreshold: 1
      })
    ).toBeUndefined();
  });

  test("returns reminder status for highlighted UI states", () => {
    const warning = buildRtoSummary("2026-01-08", state({}, 60), calendar);
    expect(
      getRtoReminderStatus(warning, { ...defaultSettings, quarterAlertThreshold: 3 })
    ).toEqual({ scope: "quarter", days: 2, isAtRisk: false });

    const danger = buildRtoSummary("2026-01-08", state({}, 70), calendar);
    expect(
      getRtoReminderStatus(danger, { ...defaultSettings, quarterAlertThreshold: 99 })
    ).toEqual({ scope: "quarter", days: -8, isAtRisk: true });
  });

  test("treats only the matching visible period as current for reminder UI", () => {
    expect(isCurrentRtoPeriod("quarter", "2026-07-02", "2026-04-01")).toBe(false);
    expect(isCurrentRtoPeriod("quarter", "2026-07-02", "2026-07-01")).toBe(true);
    expect(isCurrentRtoPeriod("month", "2026-07-02", "2026-08-01")).toBe(false);
    expect(isCurrentRtoPeriod("month", "2026-07-02", "2026-07-31")).toBe(true);
  });

  test("does not alert for a disabled target scope", () => {
    const summary = buildRtoSummary(
      "2026-01-08",
      {
        ...state({}, 60),
        settings: {
          ...defaultSettings,
          monthOfficeTargetEnabled: false,
          quarterOfficeTargetEnabled: true,
          quarterOfficeTarget: 60
        }
      },
      calendar
    );

    expect(
      getDueRtoNotification(summary, {
        ...defaultSettings,
        alertScope: "month",
        monthAlertThreshold: 99,
        monthOfficeTargetEnabled: false
      })
    ).toBeUndefined();
  });

  test("checks daily reminders only after the configured local time", () => {
    expect(isReminderTimeDue(new Date(2026, 0, 8, 9, 29), "09:30")).toBe(false);
    expect(isReminderTimeDue(new Date(2026, 0, 8, 9, 30), "09:30")).toBe(true);
    expect(isReminderTimeDue(new Date(2026, 0, 8, 18, 0), "09:30")).toBe(true);
  });

  test("computes milliseconds until the next local midnight", () => {
    expect(getMillisecondsUntilNextMidnight(new Date(2026, 0, 8, 23, 59, 0, 0))).toBe(60_000);
    expect(getMillisecondsUntilNextMidnight(new Date(2026, 0, 8, 23, 59, 59, 500))).toBe(500);
    expect(getMillisecondsUntilNextMidnight(new Date(2026, 0, 8, 0, 0, 0, 0))).toBe(24 * 60 * 60 * 1000);
  });

  test("checks weekly reminders on the configured weekday and local time", () => {
    expect(isWeeklyReminderDue(new Date(2026, 0, 9, 9, 29), 5, "09:30")).toBe(false);
    expect(getMillisecondsUntilNextWeeklyReminder(new Date(2026, 0, 9, 9, 29), 5, "09:30")).toBe(60_000);
    expect(isWeeklyReminderDue(new Date(2026, 0, 9, 9, 30), 5, "09:30")).toBe(true);
    expect(getMillisecondsUntilNextWeeklyReminder(new Date(2026, 0, 9, 9, 31), 5, "09:30")).toBe(604_740_000);
    expect(getMillisecondsUntilNextWeeklyReminder(new Date(2026, 0, 7, 8, 0), 5, "09:30")).toBe(178_200_000);
  });

  test("validates reminder weekdays", () => {
    expect([-1, 7, 1.5, Number.NaN, "5"].every((value) => !isReminderWeekday(value))).toBe(true);
    expect([0, 1, 2, 3, 4, 5, 6].every(isReminderWeekday)).toBe(true);
  });
});

describe("home metric helpers", () => {
  test("counts yearly workdays and remaining official holidays", () => {
    expect(getYearStats("2026-01-03", calendar)).toEqual({
      workdays: 259,
      remainingHolidayDays: 1
    });
  });
});
