/**
 * Radio alarm scheduling rule (pure, no platform access).
 * Days use JavaScript numbering: 0 = Sunday … 6 = Saturday.
 * An empty `days` list means a one-shot alarm (next occurrence only).
 */
export interface AlarmSchedule {
  hour: number;
  minute: number;
  days: number[];
}

/** Next date strictly after `now` on which the alarm must ring, in device local time. */
export function nextAlarmTime(schedule: AlarmSchedule, now: Date): Date {
  const { hour, minute, days } = schedule;
  for (let offset = 0; offset <= 7; offset++) {
    // Local-time constructor: keeps the wall-clock hour across daylight saving changes.
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute, 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (days.length === 0 || days.includes(candidate.getDay())) return candidate;
  }
  // Unreachable with valid days (0-6); kept as a safe fallback.
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour, minute, 0, 0);
}

/** "07:05" */
export function formatAlarmTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Parses "HH:MM" from a time input; null when invalid. */
export function parseAlarmTime(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value ?? "");
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/**
 * Volume during the progressive wake-up: starts at 5 % and rises linearly
 * to `target` over `fadeSeconds`. No fade (0 s) = target volume at once.
 */
export function fadeVolume(elapsedSeconds: number, fadeSeconds: number, target: number): number {
  if (fadeSeconds <= 0 || elapsedSeconds >= fadeSeconds) return target;
  const start = Math.min(0.05, target);
  const ratio = Math.max(0, elapsedSeconds) / fadeSeconds;
  return start + (target - start) * ratio;
}
