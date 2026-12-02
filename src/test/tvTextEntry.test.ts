import { describe, expect, it } from "vitest";
import { textEntryRequest, textEntryResult } from "@/lib/tvTextEntry";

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
