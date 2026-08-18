import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const appSource = () => readFileSync(join(dirname(fileURLToPath(import.meta.url)), "App.tsx"), "utf8");

describe("custom reminder settings", () => {
  test("saves custom reminder fields explicitly", () => {
    const source = appSource();

    expect(source).toContain("async function saveCustomReminder()");
    expect(source).not.toMatch(/onChange=\{\(event\) => updateSettings\(\{ customReminder/);
  });
});
