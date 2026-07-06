import { describe, expect, test } from "vitest";
import { defaultSettings } from "../core/rto.js";
import { isHomeMetricConfigurable } from "./App.js";

describe("home metric settings", () => {
  test("hides target-bound metric toggles when their target is disabled", () => {
    expect(isHomeMetricConfigurable("showMonthOfficeDaysOnHome", defaultSettings)).toBe(false);
    expect(isHomeMetricConfigurable("showMonthRemainingOfficeDaysOnHome", defaultSettings)).toBe(false);
    expect(isHomeMetricConfigurable("showMonthWfhPtoOnHome", defaultSettings)).toBe(false);
  });

  test("keeps quarter WFH and PTO metrics configurable", () => {
    expect(isHomeMetricConfigurable("showQuarterWfhDaysOnHome", defaultSettings)).toBe(true);
    expect(isHomeMetricConfigurable("showQuarterPtoDaysOnHome", defaultSettings)).toBe(true);
  });
});
