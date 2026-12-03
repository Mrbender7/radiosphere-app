import { describe, expect, it } from "vitest";
import { OK_QUIET_MS, isRemoteOk, keyboardCheck, okAction } from "@/lib/tvTextEntry";

describe("Google TV remote OK key", () => {
  it("recognises OK whichever form the TV WebView gives it", () => {
    expect(isRemoteOk({ key: "Enter" })).toBe(true);
    expect(isRemoteOk({ key: "Select" })).toBe(true);
    expect(isRemoteOk({ key: "Unidentified", keyCode: 23 })).toBe(true);
    expect(isRemoteOk({ key: "Unidentified", keyCode: 13 })).toBe(true);
    expect(isRemoteOk({ code: "NumpadEnter" })).toBe(true);
  });

  it("ignores every other key", () => {
    expect(isRemoteOk({ key: "ArrowDown", keyCode: 40 })).toBe(false);
    expect(isRemoteOk({ key: "a", keyCode: 65 })).toBe(false);
    expect(isRemoteOk({ key: "Escape", keyCode: 27 })).toBe(false);
    expect(isRemoteOk({})).toBe(false);
  });
});

describe("Google TV text field: OK opens the keyboard, never the selection alone", () => {
  const later = OK_QUIET_MS;

  it("unlocks a locked field on OK, whichever way the press arrives", () => {
    expect(okAction({ locked: true, source: "page", sinceChange: Infinity })).toBe("unlock");
    expect(okAction({ locked: true, source: "native", sinceChange: Infinity })).toBe("unlock");
  });

  it("counts one OK press once when the page and Android both report it", () => {
    expect(okAction({ locked: false, source: "native", sinceChange: 40 })).toBe("none");
    expect(okAction({ locked: false, source: "page", sinceChange: OK_QUIET_MS - 1 })).toBe("none");
  });

  it("locks the field again when the keyboard validates the text", () => {
    expect(okAction({ locked: false, source: "page", sinceChange: later })).toBe("lock");
  });

  it("asks for the keyboard again when OK is pressed on a field left open", () => {
    expect(okAction({ locked: false, source: "native", sinceChange: later })).toBe("show");
  });

  it("keeps a text area open on Enter, which writes a new line", () => {
    expect(okAction({ locked: false, source: "page", sinceChange: later, multiline: true })).toBe("none");
  });
});

describe("Google TV keyboard check after OK", () => {
  it("reports a keyboard that closed while the field still waits for text", () => {
    expect(keyboardCheck(false, true)).toBe("KB_CLOSED");
  });

  it("stays silent when the keyboard is on screen", () => {
    expect(keyboardCheck(true, true)).toBe("ok");
  });

  it("stays silent once typing is over or when Android cannot tell", () => {
    expect(keyboardCheck(false, false)).toBe("skip");
    expect(keyboardCheck(null, true)).toBe("skip");
    expect(keyboardCheck(undefined, true)).toBe("skip");
  });
});
