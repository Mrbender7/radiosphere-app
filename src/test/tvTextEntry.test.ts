import { describe, expect, it } from "vitest";
import { NATIVE_OK_QUIET_MS, acceptNativeOk, isRemoteOk, textEntryRequest, textEntryResult } from "@/lib/tvTextEntry";

describe("Google TV text entry window", () => {
  it("opens with the text already in the field and its title", () => {
    expect(textEntryRequest({ value: "jazz", placeholder: "Rechercher une station", type: "text" })).toEqual({
      value: "jazz", hint: "Rechercher une station", password: false, numeric: false,
    });
  });

  it("asks for a number pad on a number field and has no title for an icon-only placeholder", () => {
    expect(textEntryRequest({ value: "", placeholder: "🔍", type: "number" })).toEqual({
      value: "", hint: "", password: false, numeric: true,
    });
  });

  it("does not open on a field that cannot be edited", () => {
    expect(textEntryRequest({ value: "Ma liste", readOnly: true })).toBeNull();
    expect(textEntryRequest({ value: "", disabled: true })).toBeNull();
  });

  it("copies the validated text into the field", () => {
    expect(textEntryResult("", { value: "fip", cancelled: false })).toBe("fip");
    expect(textEntryResult("fip", { value: "", cancelled: false })).toBe("");
  });

  it("changes nothing when Back or Cancel closes the window", () => {
    expect(textEntryResult("fip", { value: "other", cancelled: true })).toBeNull();
    expect(textEntryResult("fip", null)).toBeNull();
    expect(textEntryResult("fip", {})).toBeNull();
  });

  it("changes nothing when the text is validated unchanged and respects the field's length limit", () => {
    expect(textEntryResult("fip", { value: "fip" })).toBeNull();
    expect(textEntryResult("", { value: "abcdefgh" }, 5)).toBe("abcde");
  });
});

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

  it("opens the entry window only once per OK press", () => {
    expect(acceptNativeOk(-Infinity, 1000)).toBe(true);
    // The page already opened it for this press, or the window just closed
    expect(acceptNativeOk(1000, 1000 + NATIVE_OK_QUIET_MS - 1)).toBe(false);
    expect(acceptNativeOk(1000, 1000 + NATIVE_OK_QUIET_MS)).toBe(true);
  });
});
