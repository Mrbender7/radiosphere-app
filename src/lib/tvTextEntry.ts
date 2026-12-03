/**
 * Google TV text entry: a text field stays read-only while the remote only passes over it, so
 * the television keyboard never opens by itself. OK unlocks the field and the usual keyboard
 * opens; validating or leaving locks it again. These pure rules decide what an OK press does.
 */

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

/** Quiet time after a field is unlocked or locked: one OK press reaches the page by two ways. */
export const OK_QUIET_MS = 700;

export interface OkPress {
  /** The field is read-only, waiting for OK. */
  locked: boolean;
  /** "page": the key event of the WebView; "native": Android's own relay of the remote. */
  source: "page" | "native";
  /** Milliseconds since this field was last unlocked or locked. */
  sinceChange: number;
  /** A text area: Enter writes a new line instead of validating. */
  multiline?: boolean;
}

/**
 * What OK does on a text field:
 * - "unlock": make it editable and open the keyboard;
 * - "show": already editable (keyboard closed with Back), ask for the keyboard again;
 * - "lock": the keyboard's own Enter validated the text, back to remote navigation;
 * - "none": the second signal of the same press, or a new line in a text area.
 */
export type OkAction = "unlock" | "show" | "lock" | "none";

export function okAction(press: OkPress): OkAction {
  if (press.sinceChange < OK_QUIET_MS) return "none";
  if (press.locked) return "unlock";
  // The remote's OK only reaches Android while the keyboard is closed
  if (press.source === "native") return "show";
  return press.multiline ? "none" : "lock";
}

/** How long after OK the page checks that the television keyboard really is on screen. */
export const KEYBOARD_CHECK_MS = 1000;

/**
 * Result of that check: "skip" when typing is already over or Android cannot tell (visible is
 * null, before Android 11), "KB_CLOSED" when the keyboard is not shown while the field still
 * waits for text, "ok" otherwise.
 */
export type KeyboardCheck = "ok" | "KB_CLOSED" | "skip";

export function keyboardCheck(visible: boolean | null | undefined, stillEditing: boolean): KeyboardCheck {
  if (!stillEditing || typeof visible !== "boolean") return "skip";
  return visible ? "ok" : "KB_CLOSED";
}
