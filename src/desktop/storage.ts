import { app } from "electron";
import fs from "node:fs";
import path from "node:path";
import { emptyState, formatDate, normalizeState, type RtoState } from "../core/rto.js";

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
