import { contextBridge, ipcRenderer } from "electron";
import type { DayOverride, RtoSettings, RtoState } from "../core/rto.js";

const api = {
  getState: () => ipcRenderer.invoke("state:get") as Promise<RtoState>,
  setDayOverride: (date: string, status: DayOverride) =>
    ipcRenderer.invoke("state:set-day-override", date, status) as Promise<RtoState>,
  clearDayOverride: (date: string) => ipcRenderer.invoke("state:clear-day-override", date) as Promise<RtoState>,
  updateSettings: (settings: Partial<RtoSettings>) =>
    ipcRenderer.invoke("state:update-settings", settings) as Promise<RtoState>,
  importHolidayCalendar: (calendar: unknown) =>
    ipcRenderer.invoke("state:import-holiday-calendar", calendar) as Promise<RtoState>,
  testNotification: () => ipcRenderer.invoke("notification:test") as Promise<boolean>,
  onStateChanged: (callback: (state: RtoState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: RtoState) => callback(state);
    ipcRenderer.on("state:changed", listener);
    return () => {
      ipcRenderer.off("state:changed", listener);
    };
  },
  onTodayChanged: (callback: (today: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, today: string) => callback(today);
    ipcRenderer.on("today:changed", listener);
    return () => {
      ipcRenderer.off("today:changed", listener);
    };
  }
};

contextBridge.exposeInMainWorld("rtoPlanner", api);
