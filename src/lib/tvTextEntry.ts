/**
 * Google TV text entry: OK on a text field opens an Android entry window (the WebView's own
 * keyboard is unreliable on televisions). These pure rules say what is asked and what is kept.
 */
export interface TextEntryField {
  value: string;
  type?: string;
  placeholder?: string | null;
  label?: string | null;
  maxLength?: number;
  readOnly?: boolean;
  disabled?: boolean;
}

export interface TextEntryRequest {
  value: string;
  hint: string;
  password: boolean;
  numeric: boolean;
}

export interface TextEntryAnswer {
  value?: string | null;
  cancelled?: boolean;
}

/** What the entry window is opened with; null when the field cannot be edited. */
export function textEntryRequest(field: TextEntryField): TextEntryRequest | null {
  if (field.readOnly || field.disabled) return null;
  const hint = (field.label || field.placeholder || "").replace(/\s+/g, " ").trim();
  return {
    value: field.value,
    // An icon-only placeholder (a magnifying glass) is not a title
    hint: /[\p{L}\p{N}]/u.test(hint) ? hint : "",
    password: field.type === "password",
    numeric: field.type === "number" || field.type === "tel",
  };
}

/** The text to write into the field, or null when the field must stay as it is. */
export function textEntryResult(current: string, answer: TextEntryAnswer | null | undefined, maxLength = -1): string | null {
  if (!answer || answer.cancelled || typeof answer.value !== "string") return null;
  const next = maxLength > 0 ? answer.value.slice(0, maxLength) : answer.value;
  return next === current ? null : next;
}

/** A key press as the page sees it; any of the three fields may be missing on a TV WebView. */
export interface RemoteKeyPress {
  key?: string;
  code?: string;
  keyCode?: number;
}

/** Keycode 23 is Android's centre key (DPAD_CENTER), 13 is Enter. */
const OK_KEY_NAMES = ["Enter", "Select", "NumpadEnter"];
const OK_KEY_CODES = [13, 23];

/** True when the key is the remote's OK, whichever form the WebView gives it. */
export function isRemoteOk(press: RemoteKeyPress): boolean {
  if (press.key && OK_KEY_NAMES.includes(press.key)) return true;
  if (press.code && OK_KEY_NAMES.includes(press.code)) return true;
  return typeof press.keyCode === "number" && OK_KEY_CODES.includes(press.keyCode);
}

/** Quiet time after the entry window opens or closes, so one OK press never opens it twice. */
export const NATIVE_OK_QUIET_MS = 700;

/** Whether Android's own OK signal may open the entry window, given the last open or close. */
export function acceptNativeOk(lastEntryAt: number, now: number): boolean {
  return now - lastEntryAt >= NATIVE_OK_QUIET_MS;
}
