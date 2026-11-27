import { describe, it, expect, beforeAll } from "vitest";
import { nextAlarmTime, parseAlarmTime, formatAlarmTime, fadeVolume } from "@/lib/alarmSchedule";

beforeAll(() => {
  process.env.TZ = "Europe/Brussels";
});

// Monday 4 January 2027
const monday = (h: number, m = 0) => new Date(2027, 0, 4, h, m, 0, 0);

describe("nextAlarmTime", () => {
  it("one-shot alarm later today rings today", () => {
    const next = nextAlarmTime({ hour: 7, minute: 30, days: [] }, monday(6));
    expect(next).toEqual(new Date(2027, 0, 4, 7, 30));
  });

  it("one-shot alarm whose time has passed rings tomorrow", () => {
    const next = nextAlarmTime({ hour: 7, minute: 30, days: [] }, monday(8));
    expect(next).toEqual(new Date(2027, 0, 5, 7, 30));
  });

  it("an alarm set for the current minute waits for the next day", () => {
    const next = nextAlarmTime({ hour: 7, minute: 30, days: [] }, monday(7, 30));
    expect(next).toEqual(new Date(2027, 0, 5, 7, 30));
  });

  it("weekday alarm on Friday evening skips the weekend", () => {
    const fridayEvening = new Date(2027, 0, 8, 20, 0);
    const next = nextAlarmTime({ hour: 7, minute: 0, days: [1, 2, 3, 4, 5] }, fridayEvening);
    expect(next).toEqual(new Date(2027, 0, 11, 7, 0));
    expect(next.getDay()).toBe(1);
  });

  it("single repeated day already passed today rings next week", () => {
    const next = nextAlarmTime({ hour: 7, minute: 0, days: [1] }, monday(9));
    expect(next).toEqual(new Date(2027, 0, 11, 7, 0));
  });

  it("weekend alarm asked on Monday rings on Saturday", () => {
    const next = nextAlarmTime({ hour: 9, minute: 15, days: [0, 6] }, monday(10));
    expect(next).toEqual(new Date(2027, 0, 9, 9, 15));
    expect(next.getDay()).toBe(6);
  });

  it("keeps the wall-clock hour across the switch to summer time", () => {
    // Summer time starts on Sunday 28 March 2027 in Brussels (the night is 23 h long).
    const saturday = new Date(2027, 2, 27, 8, 0);
    const next = nextAlarmTime({ hour: 7, minute: 0, days: [] }, saturday);
    expect(next.getHours()).toBe(7);
    expect(next.getDate()).toBe(28);
    expect((next.getTime() - saturday.getTime()) / 3_600_000).toBe(22);
  });
});

describe("alarm time parsing", () => {
  it("parses and formats HH:MM", () => {
    expect(parseAlarmTime("07:05")).toEqual({ hour: 7, minute: 5 });
    expect(formatAlarmTime(7, 5)).toBe("07:05");
  });
  it("rejects invalid times", () => {
    expect(parseAlarmTime("24:00")).toBeNull();
    expect(parseAlarmTime("7h30")).toBeNull();
    expect(parseAlarmTime("")).toBeNull();
  });
});

describe("fadeVolume", () => {
  it("starts at 5 % and reaches the target at the end of the fade", () => {
    expect(fadeVolume(0, 60, 1)).toBeCloseTo(0.05);
    expect(fadeVolume(30, 60, 1)).toBeCloseTo(0.525);
    expect(fadeVolume(60, 60, 1)).toBe(1);
    expect(fadeVolume(200, 60, 1)).toBe(1);
  });
  it("plays at target volume immediately when the fade is off", () => {
    expect(fadeVolume(0, 0, 0.8)).toBe(0.8);
  });
});
