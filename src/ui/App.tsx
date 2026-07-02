import { useEffect, useMemo, useState } from "react";
import {
  buildRtoSummary,
  createFallbackHolidayCalendar,
  defaultState,
  formatDate,
  getCustomCountdown,
  getDayStatus,
  getHolidayCalendar,
  getHolidayInfo,
  isDayFilteredOut,
  getMonthDates,
  getNextHolidayCountdown,
  getOfficialDayKind,
  getYearStats,
  type AppLanguage,
  type CalendarFilterKey,
  type DayOverride,
  type DayStatus,
  type HolidayCalendar,
  type OfficialDayKind,
  type RtoSettings,
  type RtoState
} from "../core/rto.js";

const today = formatDate(new Date());
const homeMetricSettings = [
  { key: "showMonthOfficeDaysOnHome", labelKey: "monthOfficeProgress" },
  { key: "showMonthRemainingOfficeDaysOnHome", labelKey: "monthTargetRemaining" },
  { key: "showQuarterOfficeDaysOnHome", labelKey: "officeProgress" },
  { key: "showQuarterRemainingOfficeDaysOnHome", labelKey: "targetRemaining" },
  { key: "showMonthWorkdaysOnHome", labelKey: "monthWorkdays" },
  { key: "showQuarterWorkdaysOnHome", labelKey: "quarterWorkdays" },
  { key: "showQuarterWfhPtoOnHome", labelKey: "flexAllowance" },
  { key: "showMonthWfhPtoOnHome", labelKey: "monthFlexAllowance" },
  { key: "showYearWorkdaysOnHome", labelKey: "yearWorkdays" },
  { key: "showYearRemainingHolidaysOnHome", labelKey: "yearRemainingHolidays" },
  { key: "showHolidayCountdownOnHome", labelKey: "countdown" }
] as const;
type HomeMetricSettingKey = (typeof homeMetricSettings)[number]["key"];
const calendarDisplayFilters = [
  { key: "workday", labelKey: "workday", dot: "workday" },
  { key: "weekend", labelKey: "weekend", dot: "weekend" },
  { key: "holiday", labelKey: "holiday", dot: "holiday" },
  { key: "makeup", labelKey: "makeup", dot: "makeup" },
  { key: "office", labelKey: "office", dot: "office" },
  { key: "wfh", labelKey: "wfh", dot: "wfh" },
  { key: "pto", labelKey: "pto", dot: "pto" }
] as const;

const text = {
  zh: {
    weekdays: ["一", "二", "三", "四", "五", "六", "日"],
    home: "首页",
    settings: "设置",
    today: "今天",
    previousMonth: "上个月",
    nextMonth: "下个月",
    previousQuarter: "上一季度",
    nextQuarter: "下一季度",
    backToToday: "回到今天",
    backToCurrentQuarter: "回到本季度",
    calendar: "日历",
    onlyMarked: "只看已标记",
    displayTypes: "显示类型",
    showAll: "全部显示",
    resetFilters: "重置筛选",
    workday: "工作日",
    weekend: "周末",
    holiday: "节假日",
    makeup: "补班",
    office: "到岗",
    wfh: "远程办公",
    pto: "请假",
    rest: "休息",
    noData: "无数据",
    none: "无",
    officialCalendar: "官方日历",
    manualMark: "手工标记",
    clear: "清除",
    month: "本月",
    quarter: "本季度",
    days: "天",
    targetPillMonth: "月度目标",
    targetPillQuarter: "季度目标",
    noTarget: "未启用目标",
    monthOfficeProgress: "月度到岗进度",
    monthTargetRemaining: "月度目标剩余",
    officeProgress: "到岗进度",
    targetRemaining: "目标剩余",
    monthWorkdays: "本月工作日",
    quarterWorkdays: "本季度工作日",
    flexAllowance: "弹性余量",
    monthFlexAllowance: "本月弹性余量",
    yearWorkdays: "今年工作日",
    yearRemainingHolidays: "今年剩余节假日",
    countdown: "倒计时",
    until: (name: string) => `距 ${name}`,
    missingHolidayBanner: (year: number) =>
      `未导入 ${year} 年节假日数据，当前日历暂按普通周一到周五显示，调休和法定假日可能不准。`,
    holidayData: "节假日数据",
    bundledDataNote: "已内置 2026 年数据；后续年份可导入 holiday-cn 年度 JSON。",
    missingDataNote: "当前年份未导入时，会显示顶部提醒，并每天最多弹一次系统通知。",
    importHolidayJson: "导入 holiday-cn JSON",
    importedYears: "已导入年份",
    importSuccess: (years: string) => `已导入：${years}`,
    importFailed: "导入失败：请选择 holiday-cn 年度 JSON 文件",
    rtoRules: "RTO 规则",
    monthTargetEnabled: "启用月度到岗目标",
    quarterTargetEnabled: "启用季度到岗目标",
    monthOfficeTarget: "月度到岗目标",
    quarterOfficeTarget: "季度到岗目标",
    homeMetrics: "首页指标",
    reminderThreshold: "提醒阈值",
    alertScope: "提醒范围",
    noActiveTarget: "未启用月度或季度目标，RTO 阈值提醒不会触发。",
    flexThreshold: "弹性余量小于等于",
    monthFlexThreshold: "本月弹性余量小于等于",
    dailyReminderTime: "每日提醒时间",
    notifications: "通知",
    notificationNote: "每天到设置时间检查一次；如果启动时已经过了当天提醒时间，会补检查一次。设置或标记变化会即时检查。同一天同一范围最多弹一次。",
    holidayNotificationNote: "节假日数据缺失提醒独立生效，每天最多一次。",
    testNotification: "测试系统通知",
    notificationSent: "已发送测试通知",
    notificationUnsupported: "当前系统不支持通知",
    countdownSettings: "倒计时",
    countdownName: "自定义倒计时名称",
    countdownDate: "自定义倒计时日期",
    countdownNamePlaceholder: "例如：年假截止",
    preferences: "偏好",
    language: "语言",
    chinese: "中文",
    english: "English",
    startup: "启动",
    launchAtLogin: "开机启动",
    ordinaryWorkday: "普通工作日",
    ordinaryWeekend: "普通周末",
    missingHolidayData: "缺少节假日数据",
    makeupDay: (name: string) => `${name}补班`,
    holidayVacation: (name: string) => `${name}假期`
  },
  en: {
    weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    home: "Home",
    settings: "Settings",
    today: "Today",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    previousQuarter: "Previous quarter",
    nextQuarter: "Next quarter",
    backToToday: "Back to today",
    backToCurrentQuarter: "Current quarter",
    calendar: "Calendar",
    onlyMarked: "Marked only",
    displayTypes: "Display types",
    showAll: "Show all",
    resetFilters: "Reset filters",
    workday: "Workday",
    weekend: "Weekend",
    holiday: "Holiday",
    makeup: "Make-up workday",
    office: "Office",
    wfh: "WFH",
    pto: "PTO",
    rest: "Rest",
    noData: "No data",
    none: "None",
    officialCalendar: "Official calendar",
    manualMark: "Manual mark",
    clear: "Clear",
    month: "This month",
    quarter: "This quarter",
    days: "days",
    targetPillMonth: "Monthly target",
    targetPillQuarter: "Quarterly target",
    noTarget: "No target enabled",
    monthOfficeProgress: "Monthly office progress",
    monthTargetRemaining: "Monthly target remaining",
    officeProgress: "Office progress",
    targetRemaining: "Target remaining",
    monthWorkdays: "Month workdays",
    quarterWorkdays: "Quarter workdays",
    flexAllowance: "Flexible allowance",
    monthFlexAllowance: "Month flexible allowance",
    yearWorkdays: "Year workdays",
    yearRemainingHolidays: "Remaining holidays",
    countdown: "Countdown",
    until: (name: string) => `Until ${name}`,
    missingHolidayBanner: (year: number) =>
      `${year} holiday data has not been imported. Calendar uses normal weekdays for now; make-up workdays and holidays may be inaccurate.`,
    holidayData: "Holiday data",
    bundledDataNote: "2026 data is bundled. Future years can be imported from holiday-cn yearly JSON.",
    missingDataNote: "When the current year is missing, the top warning is shown and a system notification appears at most once per day.",
    importHolidayJson: "Import holiday-cn JSON",
    importedYears: "Imported years",
    importSuccess: (years: string) => `Imported: ${years}`,
    importFailed: "Import failed: choose a holiday-cn yearly JSON file",
    rtoRules: "RTO rules",
    monthTargetEnabled: "Enable monthly office target",
    quarterTargetEnabled: "Enable quarterly office target",
    monthOfficeTarget: "Monthly office target",
    quarterOfficeTarget: "Quarterly office target",
    homeMetrics: "Home metrics",
    reminderThreshold: "Reminder threshold",
    alertScope: "Reminder scope",
    noActiveTarget: "No monthly or quarterly target is enabled, so RTO threshold reminders will not fire.",
    flexThreshold: "Flexible allowance at or below",
    monthFlexThreshold: "Monthly flexible allowance at or below",
    dailyReminderTime: "Daily reminder time",
    notifications: "Notifications",
    notificationNote: "The app checks once at the configured time. If it starts after that time, it checks once on startup. Settings and day mark changes check immediately. Each scope notifies at most once per day.",
    holidayNotificationNote: "Missing holiday data reminders are independent and fire at most once per day.",
    testNotification: "Test system notification",
    notificationSent: "Test notification sent",
    notificationUnsupported: "System notifications are not supported",
    countdownSettings: "Countdown",
    countdownName: "Custom countdown name",
    countdownDate: "Custom countdown date",
    countdownNamePlaceholder: "Example: PTO deadline",
    preferences: "Preferences",
    language: "Language",
    chinese: "中文",
    english: "English",
    startup: "Startup",
    launchAtLogin: "Launch at login",
    ordinaryWorkday: "Regular workday",
    ordinaryWeekend: "Regular weekend",
    missingHolidayData: "Missing holiday data",
    makeupDay: (name: string) => `${name} make-up workday`,
    holidayVacation: (name: string) => `${name} holiday`
  }
} as const satisfies Record<AppLanguage, object>;
type UiText = (typeof text)[AppLanguage];

export function App() {
  const [state, setState] = useState<RtoState>(defaultState);
  const t = text[state.settings.language];
  const weekdays = t.weekdays;
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedQuarterDate, setSelectedQuarterDate] = useState(getQuarterStart(today));
  const [view, setView] = useState<"home" | "settings">("home");
  const [holidayImportMessage, setHolidayImportMessage] = useState("");
  const [notificationTestMessage, setNotificationTestMessage] = useState("");
  const todayYear = Number(today.slice(0, 4));
  const quarterYear = Number(selectedQuarterDate.slice(0, 4));
  const selectedYear = Number(selectedMonth.slice(0, 4));
  const todayCalendar = getHolidayCalendar(todayYear, state);
  const yearCalendar = todayCalendar ?? createFallbackHolidayCalendar(todayYear);
  const quarterCalendar = getHolidayCalendar(quarterYear, state) ?? createFallbackHolidayCalendar(quarterYear);
  const nextYearCalendar = getHolidayCalendar(todayYear + 1, state);
  const importedMonthCalendar = getHolidayCalendar(selectedYear, state);
  const monthCalendar = importedMonthCalendar ?? createFallbackHolidayCalendar(selectedYear);
  const summary = buildRtoSummary(today, state, quarterCalendar, selectedQuarterDate);
  const yearStats = getYearStats(today, yearCalendar);
  const holidayCountdown = getNextHolidayCountdown(
    today,
    [todayCalendar, nextYearCalendar].filter((calendar): calendar is HolidayCalendar => Boolean(calendar))
  );
  const customCountdown = getCustomCountdown(
    today,
    state.settings.customCountdownName,
    state.settings.customCountdownDate
  );
  const activeCountdown = customCountdown ?? holidayCountdown;
  const allCalendarDisplayFiltersSelected = calendarDisplayFilters.every(
    (filter) => state.settings.calendarFilters[filter.key]
  );

  useEffect(() => {
    window.rtoPlanner.getState().then(setState);
    return window.rtoPlanner.onStateChanged(setState);
  }, []);

  const monthDates = useMemo(() => getMonthDates(`${selectedMonth}-01`), [selectedMonth]);
  const leadingBlanks = useMemo(() => (new Date(`${selectedMonth}-01T00:00:00`).getDay() + 6) % 7, [selectedMonth]);
  const selectedStatus = monthCalendar
    ? getDayStatus(selectedDate, today, state.dayOverrides, monthCalendar)
    : undefined;
  const selectedDayKind = monthCalendar ? getOfficialDayKind(selectedDate, monthCalendar) : undefined;
  const selectedHoliday = importedMonthCalendar ? getHolidayInfo(selectedDate, importedMonthCalendar) : undefined;

  function goToday() {
    setSelectedMonth(today.slice(0, 7));
    setSelectedDate(today);
    setSelectedQuarterDate(getQuarterStart(today));
  }

  function selectQuarter(offset: number) {
    const nextQuarter = shiftQuarter(selectedQuarterDate, offset);
    setSelectedQuarterDate(nextQuarter);
    setSelectedMonth(nextQuarter.slice(0, 7));
    setSelectedDate(nextQuarter);
  }

  async function setOverride(date: string, status: DayOverride) {
    setState(await window.rtoPlanner.setDayOverride(date, status));
  }

  async function clearOverride(date: string) {
    setState(await window.rtoPlanner.clearDayOverride(date));
  }

  async function updateSettings(settings: Partial<RtoSettings>) {
    setState(await window.rtoPlanner.updateSettings(settings));
  }

  async function updateCalendarFilter(key: CalendarFilterKey, checked: boolean) {
    setState(
      await window.rtoPlanner.updateSettings({
        calendarFilters: { ...state.settings.calendarFilters, [key]: checked }
      })
    );
  }

  async function setAllCalendarDisplayFilters(checked: boolean) {
    const calendarFilters = { ...state.settings.calendarFilters };
    for (const filter of calendarDisplayFilters) {
      calendarFilters[filter.key] = checked;
    }
    setState(await window.rtoPlanner.updateSettings({ calendarFilters }));
  }

  async function resetCalendarFilters() {
    setState(
      await window.rtoPlanner.updateSettings({
        calendarFilters: { ...defaultState.settings.calendarFilters }
      })
    );
  }

  async function importHolidayFile(file?: File) {
    if (!file) {
      return;
    }

    try {
      const calendar = JSON.parse(await file.text()) as unknown;
      const nextState = await window.rtoPlanner.importHolidayCalendar(calendar);
      setState(nextState);
      const years = Object.keys(nextState.holidayCalendars).sort().join("、");
      setHolidayImportMessage(t.importSuccess(years));
    } catch {
      setHolidayImportMessage(t.importFailed);
    }
  }

  async function testNotification() {
    const supported = await window.rtoPlanner.testNotification();
    setNotificationTestMessage(supported ? t.notificationSent : t.notificationUnsupported);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="topbar-title">
          <h1>RTO Planner</h1>
          <p>{today}</p>
        </div>
        <div className="topbar-actions">
          <nav aria-label="页面切换" className="top-nav">
            <button className={view === "home" ? "active" : ""} onClick={() => setView("home")}>
              {t.home}
            </button>
            <button className={view === "settings" ? "active" : ""} onClick={() => setView("settings")}>
              {t.settings}
            </button>
          </nav>
          <div className="target-pill">{targetPillText(state.settings, t)}</div>
        </div>
      </header>

      {!importedMonthCalendar && (
        <div className="banner danger">{t.missingHolidayBanner(selectedYear)}</div>
      )}

      {view === "home" && (
        <>
          <section className="quarter-switcher" aria-label="季度选择">
            <button className="secondary" onClick={() => selectQuarter(-1)}>
              {t.previousQuarter}
            </button>
            <strong>{quarterLabel(selectedQuarterDate)}</strong>
            <button className="secondary" onClick={() => selectQuarter(1)}>
              {t.nextQuarter}
            </button>
            <button className="secondary" onClick={goToday}>
              {t.backToCurrentQuarter}
            </button>
          </section>

          <section className="summary-grid">
            {state.settings.monthOfficeTargetEnabled && state.settings.showMonthOfficeDaysOnHome && (
              <Metric label={t.monthOfficeProgress} value={summary.month.officeDays} suffix={t.days} />
            )}
            {state.settings.monthOfficeTargetEnabled && state.settings.showMonthRemainingOfficeDaysOnHome && (
              <Metric label={t.monthTargetRemaining} value={summary.month.remainingOfficeDays} suffix={t.days} />
            )}
            {state.settings.quarterOfficeTargetEnabled && state.settings.showQuarterOfficeDaysOnHome && (
              <Metric label={t.officeProgress} value={summary.quarter.officeDays} suffix={t.days} />
            )}
            {state.settings.quarterOfficeTargetEnabled && state.settings.showQuarterRemainingOfficeDaysOnHome && (
              <Metric label={t.targetRemaining} value={summary.quarter.remainingOfficeDays} suffix={t.days} />
            )}
            {state.settings.showMonthWorkdaysOnHome && (
              <Metric label={t.monthWorkdays} value={summary.month.workdays} suffix={t.days} />
            )}
            {state.settings.showQuarterWorkdaysOnHome && (
              <Metric label={t.quarterWorkdays} value={summary.quarter.workdays} suffix={t.days} />
            )}
            {state.settings.quarterOfficeTargetEnabled && state.settings.showQuarterWfhPtoOnHome && (
              <Metric
                label={t.flexAllowance}
                value={summary.quarter.availableWfhPtoDays}
                suffix={t.days}
                danger={summary.quarter.isAtRisk}
              />
            )}
            {state.settings.monthOfficeTargetEnabled && state.settings.showMonthWfhPtoOnHome && (
              <Metric
                label={t.monthFlexAllowance}
                value={summary.month.availableWfhPtoDays}
                suffix={t.days}
                danger={summary.month.isAtRisk}
              />
            )}
            {state.settings.showYearWorkdaysOnHome && (
              <Metric label={t.yearWorkdays} value={yearStats.workdays} suffix={t.days} />
            )}
            {state.settings.showYearRemainingHolidaysOnHome && (
              <Metric label={t.yearRemainingHolidays} value={yearStats.remainingHolidayDays} suffix={t.days} />
            )}
            {state.settings.showHolidayCountdownOnHome && activeCountdown && (
              <Metric
                label={t.until(activeCountdown.name)}
                value={activeCountdown.daysUntil}
                suffix={t.days}
                sublabel={activeCountdown.date}
              />
            )}
          </section>
        </>
      )}

      {view === "home" ? (
        <section className="workspace">
          <aside className="calendar-filter-panel">
            <div className="filter-section">
              <h2>{t.calendar}</h2>
              <button className="secondary full-width" onClick={goToday}>
                {t.today}
              </button>
              <label className="filter-row">
                <input
                  checked={state.settings.calendarFilters.onlyMarked}
                  type="checkbox"
                  onChange={(event) => updateCalendarFilter("onlyMarked", event.target.checked)}
                />
                <span>{t.onlyMarked}</span>
              </label>
            </div>
            <div className="filter-section">
              <h3>{t.displayTypes}</h3>
              <label className="filter-row">
                <input
                  checked={allCalendarDisplayFiltersSelected}
                  type="checkbox"
                  onChange={(event) => setAllCalendarDisplayFilters(event.target.checked)}
                />
                <span>{t.showAll}</span>
              </label>
              {calendarDisplayFilters.map((filter) => (
                <label className="filter-row" key={filter.key}>
                  <input
                    checked={state.settings.calendarFilters[filter.key]}
                    type="checkbox"
                    onChange={(event) => updateCalendarFilter(filter.key, event.target.checked)}
                  />
                  <i className={`legend-dot ${filter.dot}`} />
                  <span>{t[filter.labelKey]}</span>
                </label>
              ))}
              <button className="secondary full-width" onClick={resetCalendarFilters}>
                {t.resetFilters}
              </button>
            </div>
          </aside>

          <div className="calendar-panel">
            <div className="panel-heading">
              <button aria-label={t.previousMonth} onClick={() => setSelectedMonth(shiftMonth(selectedMonth, -1))}>
                ‹
              </button>
              <div className="calendar-title">
                <h2>{selectedMonth}</h2>
                <button className="today-button" onClick={goToday}>
                  {t.backToToday}
                </button>
              </div>
              <button aria-label={t.nextMonth} onClick={() => setSelectedMonth(shiftMonth(selectedMonth, 1))}>
                ›
              </button>
            </div>

            <div className="calendar-grid">
              {weekdays.map((day) => (
                <div className="weekday" key={day}>
                  {day}
                </div>
              ))}
              {Array.from({ length: leadingBlanks }).map((_, index) => (
                <div className="blank-day" key={`blank-${index}`} />
              ))}
              {monthDates.map((date) => {
                const status = getDayStatus(date, today, state.dayOverrides, monthCalendar);
                const holiday = getHolidayInfo(date, monthCalendar);
                const dayKind = getOfficialDayKind(date, monthCalendar);
                const label = dayCellLabel(status, dayKind, t, holiday);
                const filteredOut = isDayFilteredOut(status, dayKind, state.settings.calendarFilters);
                return (
                  <button
                    className={`day-cell ${officialClass(dayKind)} ${statusClass(status)} ${
                      date === selectedDate ? "selected" : ""
                    } ${date === today ? "today" : ""} ${filteredOut ? "filtered-out" : ""}`}
                    key={date}
                    title={dayTitle(date, status, dayKind, t, holiday)}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span className="day-number">{Number(date.slice(8, 10))}</span>
                    <small>{label}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="side-panel">
            <section className="day-actions">
              <h2>{selectedDate}</h2>
              <p
                className={`status-chip ${selectedStatus ? statusClass(selectedStatus) : ""} ${
                  selectedDayKind ? officialClass(selectedDayKind) : ""
                }`}
              >
                {selectedStatus ? visibleStatusLabel(selectedStatus, selectedDayKind, t, selectedHoliday) : t.noData}
              </p>
              <dl className="day-detail-list">
                <div>
                  <dt>{t.officialCalendar}</dt>
                  <dd>{officialDayText(selectedHoliday, selectedStatus, t)}</dd>
                </div>
                <div>
                  <dt>{t.manualMark}</dt>
                  <dd>{state.dayOverrides[selectedDate] ? overrideLabel(state.dayOverrides[selectedDate], t) : t.none}</dd>
                </div>
              </dl>
              <div className="action-row">
                <button onClick={() => setOverride(selectedDate, "WFH")}>{t.wfh}</button>
                <button onClick={() => setOverride(selectedDate, "PTO")}>{t.pto}</button>
                <button className="secondary" onClick={() => clearOverride(selectedDate)}>
                  {t.clear}
                </button>
              </div>
              <div className="legend-strip">
                <span>
                  <i className="legend-dot workday" /> {t.workday}
                </span>
                <span>
                  <i className="legend-dot weekend" /> {t.weekend}
                </span>
                <span>
                  <i className="legend-dot holiday" /> {t.holiday}
                </span>
                <span>
                  <i className="legend-dot makeup" /> {t.makeup}
                </span>
                <span>
                  <i className="legend-dot wfh" /> {t.wfh}
                </span>
                <span>
                  <i className="legend-dot pto" /> {t.pto}
                </span>
              </div>
            </section>
          </aside>
        </section>
      ) : (
        <section className="settings-view">
          <SettingsPanel
            holidayImportMessage={holidayImportMessage}
            importHolidayFile={importHolidayFile}
            notificationTestMessage={notificationTestMessage}
            state={state}
            t={t}
            testNotification={testNotification}
            updateSettings={updateSettings}
          />
        </section>
      )}
    </main>
  );
}

function Metric({
  label,
  sublabel,
  value,
  suffix,
  danger = false
}: {
  label: string;
  sublabel?: string;
  value: number;
  suffix: string;
  danger?: boolean;
}) {
  return (
    <article className={`metric ${danger ? "danger" : ""}`}>
      <span>{label}</span>
      <strong>
        {value}
        <small>{suffix}</small>
      </strong>
      {sublabel && <em>{sublabel}</em>}
    </article>
  );
}

function SettingsPanel({
  holidayImportMessage,
  importHolidayFile,
  notificationTestMessage,
  state,
  t,
  testNotification,
  updateSettings
}: {
  holidayImportMessage: string;
  importHolidayFile: (file?: File) => Promise<void>;
  notificationTestMessage: string;
  state: RtoState;
  t: UiText;
  testNotification: () => Promise<void>;
  updateSettings: (settings: Partial<RtoSettings>) => Promise<void>;
}) {
  const importedYears = Object.keys(state.holidayCalendars).sort();
  const enabledAlertScopes: Array<{ value: RtoSettings["alertScope"]; label: string }> = [];
  if (state.settings.quarterOfficeTargetEnabled) {
    enabledAlertScopes.push({ value: "quarter", label: t.quarter });
  }
  if (state.settings.monthOfficeTargetEnabled) {
    enabledAlertScopes.push({ value: "month", label: t.month });
  }
  const alertThresholdKey =
    state.settings.alertScope === "month" ? "monthAlertThreshold" : "quarterAlertThreshold";
  const alertThresholdLabel =
    state.settings.alertScope === "month" ? t.monthFlexThreshold : t.flexThreshold;

  return (
    <section className="settings-panel settings-panel-page">
      <h2>{t.settings}</h2>
      <div className="setting-section">
        <h3>{t.preferences}</h3>
        <label>
          <span>{t.language}</span>
          <select
            value={state.settings.language}
            onChange={(event) => updateSettings({ language: event.target.value as AppLanguage })}
          >
            <option value="zh">{t.chinese}</option>
            <option value="en">{t.english}</option>
          </select>
        </label>
      </div>
      <div className="setting-section">
        <h3>{t.holidayData}</h3>
        <p className="setting-note">{t.bundledDataNote}</p>
        <p className="setting-note">{t.missingDataNote}</p>
        <label>
          <span>{t.importHolidayJson}</span>
          <input
            accept=".json,application/json"
            type="file"
            onChange={(event) => {
              void importHolidayFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
        <p className="setting-note">
          {t.importedYears}: {importedYears.length > 0 ? importedYears.join("、") : t.none}
        </p>
        {holidayImportMessage && <p className="setting-message">{holidayImportMessage}</p>}
      </div>
      <div className="setting-section">
        <h3>{t.rtoRules}</h3>
        <label className="checkbox-row">
          <input
            checked={state.settings.monthOfficeTargetEnabled}
            type="checkbox"
            onChange={(event) => updateSettings({ monthOfficeTargetEnabled: event.target.checked })}
          />
          <span>{t.monthTargetEnabled}</span>
        </label>
        <label>
          <span>{t.monthOfficeTarget}</span>
          <input
            disabled={!state.settings.monthOfficeTargetEnabled}
            min={1}
            type="number"
            value={state.settings.monthOfficeTarget}
            onChange={(event) => updateSettings({ monthOfficeTarget: Number(event.target.value) })}
          />
        </label>
        <label className="checkbox-row">
          <input
            checked={state.settings.quarterOfficeTargetEnabled}
            type="checkbox"
            onChange={(event) => updateSettings({ quarterOfficeTargetEnabled: event.target.checked })}
          />
          <span>{t.quarterTargetEnabled}</span>
        </label>
        <label>
          <span>{t.quarterOfficeTarget}</span>
          <input
            disabled={!state.settings.quarterOfficeTargetEnabled}
            min={1}
            type="number"
            value={state.settings.quarterOfficeTarget}
            onChange={(event) => updateSettings({ quarterOfficeTarget: Number(event.target.value) })}
          />
        </label>
      </div>
      <div className="setting-section">
        <h3>{t.homeMetrics}</h3>
        {homeMetricSettings.map((metric) => (
          <label className="checkbox-row" key={metric.key}>
            <input
              checked={state.settings[metric.key]}
              type="checkbox"
              onChange={(event) => updateHomeMetric(updateSettings, metric.key, event.target.checked)}
            />
            <span>{String(t[metric.labelKey])}</span>
          </label>
        ))}
      </div>
      <div className="setting-section">
        <h3>{t.countdownSettings}</h3>
        <label>
          <span>{t.countdownName}</span>
          <input
            maxLength={40}
            placeholder={t.countdownNamePlaceholder}
            type="text"
            value={state.settings.customCountdownName}
            onChange={(event) => updateSettings({ customCountdownName: event.target.value })}
          />
        </label>
        <label>
          <span>{t.countdownDate}</span>
          <input
            type="date"
            value={state.settings.customCountdownDate}
            onChange={(event) => updateSettings({ customCountdownDate: event.target.value })}
          />
        </label>
      </div>
      <div className="setting-section">
        <h3>{t.reminderThreshold}</h3>
        {enabledAlertScopes.length > 0 ? (
          <>
            <label>
              <span>{t.alertScope}</span>
              <select
                value={state.settings.alertScope}
                onChange={(event) => updateSettings({ alertScope: event.target.value as RtoSettings["alertScope"] })}
              >
                {enabledAlertScopes.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{alertThresholdLabel}</span>
              <input
                min={0}
                type="number"
                value={state.settings[alertThresholdKey]}
                onChange={(event) =>
                  updateSettings({ [alertThresholdKey]: Number(event.target.value) } as Partial<RtoSettings>)
                }
              />
            </label>
          </>
        ) : (
          <p className="setting-note">{t.noActiveTarget}</p>
        )}
        <label>
          <span>{t.dailyReminderTime}</span>
          <input
            type="time"
            value={state.settings.dailyReminderTime}
            onChange={(event) => updateSettings({ dailyReminderTime: event.target.value })}
          />
        </label>
      </div>
      <div className="setting-section">
        <h3>{t.notifications}</h3>
        <p className="setting-note">{t.notificationNote}</p>
        <p className="setting-note">{t.holidayNotificationNote}</p>
        <button className="secondary" onClick={testNotification}>
          {t.testNotification}
        </button>
        {notificationTestMessage && <p className="setting-message">{notificationTestMessage}</p>}
      </div>
      <div className="setting-section">
        <h3>{t.startup}</h3>
        <label className="checkbox-row">
          <input
            checked={state.settings.launchAtLogin}
            type="checkbox"
            onChange={(event) => updateSettings({ launchAtLogin: event.target.checked })}
          />
          <span>{t.launchAtLogin}</span>
        </label>
      </div>
    </section>
  );
}

function updateHomeMetric(
  updateSettings: (settings: Partial<RtoSettings>) => Promise<void>,
  key: HomeMetricSettingKey,
  checked: boolean
) {
  void updateSettings({ [key]: checked } as Partial<RtoSettings>);
}

function targetPillText(settings: RtoSettings, t: UiText): string {
  const targets = [
    settings.monthOfficeTargetEnabled ? `${t.targetPillMonth} ${settings.monthOfficeTarget} ${t.days}` : "",
    settings.quarterOfficeTargetEnabled ? `${t.targetPillQuarter} ${settings.quarterOfficeTarget} ${t.days}` : ""
  ].filter(Boolean);
  return targets.length > 0 ? targets.join(" / ") : t.noTarget;
}

function shiftMonth(month: string, offset: number): string {
  const date = new Date(`${month}-01T00:00:00`);
  date.setMonth(date.getMonth() + offset);
  return formatDate(date).slice(0, 7);
}

function shiftQuarter(date: string, offset: number): string {
  const local = new Date(`${date}T00:00:00`);
  local.setMonth(local.getMonth() + offset * 3);
  return getQuarterStart(formatDate(local));
}

function getQuarterStart(date: string): string {
  const local = new Date(`${date}T00:00:00`);
  const quarterStartMonth = Math.floor(local.getMonth() / 3) * 3;
  return formatDate(new Date(local.getFullYear(), quarterStartMonth, 1));
}

function quarterLabel(date: string): string {
  const local = new Date(`${date}T00:00:00`);
  return `${local.getFullYear()} Q${Math.floor(local.getMonth() / 3) + 1}`;
}

function visibleStatusLabel(
  status: DayStatus,
  kind: OfficialDayKind | undefined,
  t: UiText,
  holiday?: { name: string; isOffDay: boolean }
): string {
  if (status === "WFH" || status === "PTO") {
    return statusLabel(status, t);
  }
  if (kind === "Makeup") {
    return holiday ? t.makeupDay(holiday.name) : t.makeup;
  }
  if (kind === "Holiday") {
    return holiday?.name ?? t.holiday;
  }
  if (kind === "Weekend") {
    return t.weekend;
  }
  return statusLabel(status, t);
}

function statusLabel(status: DayStatus, t: UiText): string {
  return {
    Office: t.office,
    WFH: t.wfh,
    PTO: t.pto,
    Rest: t.rest,
    FutureWorkday: t.workday
  }[status];
}

function overrideLabel(status: DayOverride, t: UiText): string {
  return status === "WFH" ? t.wfh : t.pto;
}

function statusClass(status: DayStatus): string {
  return {
    Office: "office",
    WFH: "wfh",
    PTO: "pto",
    Rest: "rest",
    FutureWorkday: "future"
  }[status];
}

function officialClass(kind: OfficialDayKind): string {
  return {
    Workday: "official-workday",
    Weekend: "official-weekend",
    Holiday: "official-holiday",
    Makeup: "official-makeup"
  }[kind];
}

function dayCellLabel(
  status: DayStatus,
  kind: OfficialDayKind,
  t: UiText,
  holiday?: { name: string; isOffDay: boolean }
): string {
  if (holiday) {
    return holiday.isOffDay ? holiday.name : t.makeupDay(holiday.name);
  }

  if (kind === "Weekend") {
    return t.weekend;
  }

  return statusLabel(status, t);
}

function dayTitle(
  date: string,
  status: DayStatus,
  kind: OfficialDayKind,
  t: UiText,
  holiday?: { name: string; isOffDay: boolean }
): string {
  const official = dayCellLabel(status, kind, t, holiday);
  return `${date} · ${official}`;
}

function officialDayText(
  holiday: { name: string; isOffDay: boolean } | undefined,
  status: DayStatus | undefined,
  t: UiText
): string {
  if (!status) {
    return t.missingHolidayData;
  }
  if (holiday) {
    return holiday.isOffDay ? t.holidayVacation(holiday.name) : t.makeupDay(holiday.name);
  }
  return status === "Rest" ? t.ordinaryWeekend : t.ordinaryWorkday;
}
