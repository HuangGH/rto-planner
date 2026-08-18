import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const appSource = () => readFileSync(join(dirname(fileURLToPath(import.meta.url)), "App.tsx"), "utf8");

describe("app date refresh", () => {
  test("does not freeze today at module load time", () => {
    expect(appSource()).not.toMatch(/^const today = formatDate\(new Date\(\)\);$/m);
  });
});
