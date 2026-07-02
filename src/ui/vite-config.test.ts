import { describe, expect, test } from "vitest";
import config from "../../vite.config.js";

describe("Vite Electron production config", () => {
  test("uses relative asset paths for file:// loading", () => {
    expect(config.base).toBe("./");
  });
});
