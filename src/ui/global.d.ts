import type { DayOverride, RtoSettings, RtoState } from "../core/rto";

interface RtoPlannerApi {
  getState: () => Promise<RtoState>;
  setDayOverride: (date: string, status: DayOverride) => Promise<RtoState>;
  clearDayOverride: (date: string) => Promise<RtoState>;
  updateSettings: (settings: Partial<RtoSettings>) => Promise<RtoState>;
  importHolidayCalendar: (calendar: unknown) => Promise<RtoState>;
  testNotification: () => Promise<boolean>;
  onStateChanged: (callback: (state: RtoState) => void) => () => void;
  onTodayChanged: (callback: (today: string) => void) => () => void;
}

declare global {
  interface Window {
    rtoPlanner: RtoPlannerApi;
    rtoPlannerEnvironment?: "desktop" | "extension";
  }
}
