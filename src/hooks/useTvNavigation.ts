import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Capacitor } from "@capacitor/core";
import { KEYBOARD_CHECK_MS, OK_QUIET_MS, isRemoteOk, keyboardCheck, okAction } from "@/lib/tvTextEntry";
import { isClippedAway, pickNeighborInAreaFirst, pickRowControl, rowExit, type TvDirection, type TvRect } from "@/lib/tvFocus";
import { RadioAutoPlugin } from "@/plugins/RadioAutoPlugin";

const FOCUSABLE =
  'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"], [role="slider"], [role="switch"], [role="combobox"], [role="tab"]';
/** Layers that capture the remote while they are open (dialogs, full-screen player, sheets). */
const SCOPE = '[role="dialog"], [role="alertdialog"], [role="listbox"], [data-tv-scope], .fixed.inset-0';
/** Drop-down lists move their own highlight; they only need to capture the remote. */
const SELF_DRIVEN = '[role="listbox"], [role="menu"]';
const KEY_TO_DIRECTION: Record<string, TvDirection> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

function isUsable(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return false;
  if (el.getAttribute("aria-hidden") === "true" || el.closest('[aria-hidden="true"], [inert]')) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return false;
  const style = getComputedStyle(el);
  if (style.visibility === "hidden" || style.pointerEvents === "none") return false;
  return !isHiddenByFold(el, rect);
}

const CLIPPING = ["hidden", "clip"];
const SCROLLING = ["auto", "scroll"];

/**
 * Inside a folded section (settings menus squeezed to zero height) the options still exist
 * behind the fold. The walk stops at the first scrolling ancestor: what a page scrolls out
 * of view stays reachable.
 */
function isHiddenByFold(el: HTMLElement, rect: DOMRect): boolean {
  let node = el.parentElement;
  while (node && node !== document.body) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (SCROLLING.includes(overflowX) || SCROLLING.includes(overflowY)) return false;
    if ((CLIPPING.includes(overflowX) || CLIPPING.includes(overflowY))
      && isClippedAway(rect, node.getBoundingClientRect())) return true;
    node = node.parentElement;
  }
  return false;
}

/** A list row whose own controls (heart, menu) are reached with left and right. */
const ROW = "[data-tv-row]";
/** The bar pinned under the page, reached by going right past the end of a line. */
const PINNED_BAR = "[data-tv-miniplayer]";

/**
 * A control nested in another one (the heart on a station tile) is skipped: one stop per card.
 * Only list rows (`data-tv-row`) open their controls, through `rowControls`.
 */
export function tvFocusables(scope: ParentNode): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    el => isUsable(el) && !el.parentElement?.closest(FOCUSABLE),
  );
}

function containsCentre(outer: DOMRect, inner: DOMRect): boolean {
  const x = (inner.left + inner.right) / 2;
  const y = (inner.top + inner.bottom) / 2;
  return x >= outer.left && x <= outer.right && y >= outer.top && y <= outer.bottom;
}

/** The controls of a list row: those nested in it and those laid over it (favourite menu). */
function rowControls(row: HTMLElement, scope: ParentNode): HTMLElement[] {
  const rect = row.getBoundingClientRect();
  const nested = Array.from(row.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(isUsable);
  const laidOver = tvFocusables(scope).filter(
    el => el !== row && !el.matches(`${ROW}, ${PINNED_BAR}`) && !el.contains(row)
      && scrollAreaOf(el) === scrollAreaOf(row) && containsCentre(rect, el.getBoundingClientRect()),
  );
  return [...nested, ...laidOver];
}

/** The list row a control belongs to, if any. */
function rowOf(el: HTMLElement, scope: ParentNode): HTMLElement | null {
  if (el.matches(ROW)) return null;
  const parent = el.parentElement?.closest<HTMLElement>(ROW);
  if (parent) return parent;
  if (el.matches(PINNED_BAR)) return null;
  const rect = el.getBoundingClientRect();
  return Array.from(scope.querySelectorAll<HTMLElement>(ROW)).find(
    row => isUsable(row) && scrollAreaOf(row) === scrollAreaOf(el) && containsCentre(row.getBoundingClientRect(), rect),
  ) ?? null;
}

function zIndexOf(el: HTMLElement): number {
  let node: HTMLElement | null = el;
  while (node && node !== document.body) {
    const z = parseInt(getComputedStyle(node).zIndex, 10);
    if (!Number.isNaN(z)) return z;
    node = node.parentElement;
  }
  return 0;
}

/** The top-most open layer that holds something to select, or the whole page. */
export function currentTvScope(): HTMLElement {
  let best: HTMLElement = document.body;
  let bestZ = -Infinity;
  document.querySelectorAll<HTMLElement>(SCOPE).forEach(el => {
    if (el.getBoundingClientRect().width < 1) return;
    if (!el.matches(SELF_DRIVEN) && tvFocusables(el).length === 0) return;
    const z = zIndexOf(el);
    if (z >= bestZ) {
      best = el;
      bestZ = z;
    }
  });
  return best;
}

function rectOf(el: HTMLElement): TvRect {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

const TEXT_TYPES = ["text", "search", "email", "url", "number", "password", "tel"];
/** Marks a field this hook made read-only, as opposed to one the app keeps read-only itself. */
const LOCKED = "data-tv-locked";
type TextField = HTMLInputElement | HTMLTextAreaElement;
/** The field OK has opened for typing; every other text field stays read-only. */
let editing: TextField | null = null;
/** True while a field is re-selected to wake the keyboard: the app must not see it leave. */
let refocusing = false;
/** When each field was last unlocked or locked, so one OK press never counts twice. */
const lastChange = new WeakMap<HTMLElement, number>();

function isTextField(el: Element | null): el is TextField {
  if (el instanceof HTMLTextAreaElement) return true;
  return el instanceof HTMLInputElement && TEXT_TYPES.includes(el.type);
}

function isLocked(el: TextField): boolean {
  return el.hasAttribute(LOCKED);
}

/** A field the app itself keeps read-only or disabled is never opened. */
function canType(el: TextField): boolean {
  return !el.disabled && (!el.readOnly || isLocked(el));
}

function sinceChange(el: TextField): number {
  return Date.now() - (lastChange.get(el) ?? -Infinity);
}

/** Read-only: the television keyboard stays closed while the remote passes over the field. */
function lockField(el: TextField) {
  if (el === editing || isLocked(el) || el.readOnly || el.disabled) return;
  el.readOnly = true;
  el.setAttribute(LOCKED, "");
}

function unlockField(el: TextField) {
  if (!isLocked(el)) return;
  el.readOnly = false;
  el.removeAttribute(LOCKED);
}

/** Why the keyboard could not be asked for, shown on screen so a TV test can tell which step failed. */
function failureCode(error: unknown): string {
  const e = error as { code?: unknown; message?: unknown } | null;
  if (e && typeof e.code === "string" && e.code) return e.code;
  if (e && typeof e.message === "string" && e.message) return e.message.slice(0, 40);
  return "UNKNOWN";
}

/** One line per open or close in the Android log, so a TV test shows what closed the keyboard. */
function trace(step: string, reason: string) {
  console.info(`[RadioSphere][TV-KB] ${step} reason=${reason}`);
}

/**
 * Selecting the field again, now editable, is what makes the WebView open its own keyboard.
 * Android is never asked for the keyboard on top of that: its request closed the one the
 * WebView had just opened (logcat: HIDE_SOFT_INPUT 10 to 40 ms after it).
 */
function reselect(el: TextField) {
  refocusing = true;
  try {
    el.blur();
    el.focus({ preventScroll: true });
  } finally {
    refocusing = false;
  }
  try {
    el.setSelectionRange(el.value.length, el.value.length);
  } catch {
    // Number and e-mail fields have no cursor position to set
  }
}

/** A moment after OK, checks with Android that the keyboard is on screen; a coded message if not. */
function checkKeyboard(el: TextField, onFail: (code: string) => void) {
  if (!Capacitor.isNativePlatform()) return;
  window.setTimeout(() => {
    const stillEditing = editing === el && document.activeElement === el;
    if (!stillEditing) return;
    RadioAutoPlugin.getKeyboardState()
      .then(state => {
        const result = keyboardCheck(state?.visible, editing === el && document.activeElement === el);
        trace("check", result);
        if (result === "KB_CLOSED") onFail(result);
      })
      .catch(error => onFail(failureCode(error)));
  }, KEYBOARD_CHECK_MS);
}

/** OK on a text field: it becomes editable and the television's usual keyboard opens. */
function openField(el: TextField, reason: string, onFail: (code: string) => void) {
  unlockField(el);
  editing = el;
  lastChange.set(el, Date.now());
  trace("open", reason);
  reselect(el);
  checkKeyboard(el, onFail);
}

/** Already editable, keyboard closed with Back: OK opens it again the same way. */
function reopenField(el: TextField, onFail: (code: string) => void) {
  lastChange.set(el, Date.now());
  trace("reopen", "ok-native");
  reselect(el);
  checkKeyboard(el, onFail);
}

/** Typing is over (validated, or the selection moved away): read-only again, keyboard closed. */
function closeField(el: TextField, reason: string) {
  if (editing === el) editing = null;
  lastChange.set(el, Date.now());
  trace("close", reason);
  lockField(el);
}

/** The page (or list) that scrolls around an element; null when it sits in a fixed bar. */
function scrollAreaOf(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node && node !== document.body) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight + 1) return node;
    node = node.parentElement;
  }
  return null;
}

function focusElement(el: HTMLElement) {
  if (isTextField(el)) lockField(el);
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function focusDefault(scope: HTMLElement) {
  const preferred = scope.querySelector<HTMLElement>("[data-tv-autofocus]");
  const target = preferred && isUsable(preferred) ? preferred : tvFocusables(scope)[0];
  if (target) focusElement(target);
}

/** What the arrows do on the focused control itself instead of moving the selection. */
function keepsArrow(el: HTMLElement, direction: TvDirection): boolean {
  const horizontal = direction === "left" || direction === "right";
  if (el.closest('[role="listbox"], [role="menu"]')) return true; // open drop-down list
  if (el.getAttribute("role") === "slider") {
    return (el.getAttribute("aria-orientation") === "vertical") !== horizontal;
  }
  if (el instanceof HTMLInputElement) {
    if (el.type === "range") return horizontal;
  }
  // The television keyboard takes the arrows while it is open; closed, they move the selection
  return false;
}

/**
 * Back key on the remote: closes the top-most open window. Returns false when none is open,
 * so the usual back order (full-screen player, home, exit) applies.
 */
export function closeTopTvLayer(): boolean {
  const layer = currentTvScope();
  if (layer === document.body) return false;
  const close = layer.querySelector<HTMLElement>("[data-tv-close]");
  if (close) {
    close.click();
    return true;
  }
  if (layer.matches(`[role="dialog"][data-state], [role="alertdialog"][data-state], ${SELF_DRIVEN}`)) {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    return true;
  }
  return false;
}

/**
 * Remote-control navigation for Google TV: arrows move the selection to the nearest element,
 * OK activates it. Does nothing at all unless `enabled` (TV mode).
 */
export function useTvNavigation(enabled: boolean, entryFailedText = "Text entry unavailable") {
  const failText = useRef(entryFailedText);
  failText.current = entryFailedText;

  useEffect(() => {
    if (!enabled) return;

    let scope = currentTvScope();
    const returnFocus = new WeakMap<HTMLElement, HTMLElement>();
    /** The element the selection left to reach the mini player. */
    let barOrigin: HTMLElement | null = null;
    const onEntryFail = (code: string) => toast.error(`${failText.current} (${code})`, { duration: 8000 });

    const onKeyDown = (event: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[event.key];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!direction) {
        // OK on a selected text field opens the keyboard; the keyboard's Enter closes it
        if (isRemoteOk(event) && isTextField(active) && canType(active)) {
          const field = active;
          const elapsed = sinceChange(field);
          const action = event.repeat ? "none" : okAction({
            locked: isLocked(field), source: "page", sinceChange: elapsed, multiline: field instanceof HTMLTextAreaElement,
          });
          if (action === "unlock") {
            event.preventDefault();
            event.stopPropagation();
            openField(field, "ok-page", onEntryFail);
          } else if (action === "lock") {
            // The page first handles this Enter (search, save), then the field closes
            window.setTimeout(() => {
              if (editing === field) closeField(field, "enter");
            }, 0);
          } else if (isLocked(field) || elapsed < OK_QUIET_MS) {
            // Same press seen twice, or OK held down: it must not validate anything
            event.preventDefault();
            event.stopPropagation();
          }
          return;
        }
        // OK on an element that is not a native button
        if (event.key === "Enter" && active && !["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA"].includes(active.tagName)
          && !active.closest('[role="listbox"], [role="menu"]')
          && ["button", "tab"].includes(active.getAttribute("role") ?? "button") && active !== document.body) {
          event.preventDefault();
          active.click();
        }
        return;
      }

      const area = currentTvScope();
      if (area.matches(SELF_DRIVEN)) return;
      if (active && area.contains(active) && active !== document.body && keepsArrow(active, direction)) return;

      event.preventDefault();
      event.stopPropagation();

      if (!active || active === document.body || !area.contains(active) || !isUsable(active)) {
        focusDefault(area);
        return;
      }
      const bar = area.querySelector<HTMLElement>(PINNED_BAR);
      const toBar = (from: HTMLElement) => {
        if (!bar || !isUsable(bar)) return false;
        barOrigin = from;
        focusElement(bar);
        return true;
      };

      // From the mini player, up or left goes back to where the selection came from
      if (active.matches(PINNED_BAR) && (direction === "up" || direction === "left")
        && barOrigin && barOrigin.isConnected && area.contains(barOrigin) && isUsable(barOrigin)) {
        focusElement(barOrigin);
        return;
      }

      // Inside a list row: left and right walk the station, its heart and its menu
      const row = active.matches(ROW) ? active : rowOf(active, area);
      let from = active;
      if (row) {
        const controls = rowControls(row, area).filter(el => el !== active);
        const next = pickRowControl(rectOf(active), controls.map(rectOf), direction);
        if (next >= 0) {
          focusElement(controls[next]);
          return;
        }
        if (active !== row) {
          const exit = rowExit(rectOf(active), rectOf(row), direction);
          if (exit === "row") {
            focusElement(row);
            return;
          }
          if (exit === "bar") {
            toBar(active);
            return;
          }
          // Up, down and outwards: as if the station itself were selected
          from = row;
        }
      }

      const candidates = tvFocusables(area).filter(el => el !== from && el !== active);
      const page = scrollAreaOf(from);
      const sameArea = candidates.map(el => !!page && page.contains(el));
      const index = pickNeighborInAreaFirst(rectOf(from), candidates.map(rectOf), sameArea, direction);
      if (index >= 0) {
        if (candidates[index].matches(PINNED_BAR)) barOrigin = active;
        focusElement(candidates[index]);
        return;
      }
      // Nothing left on the right of the page: jump to the mini player
      if (direction === "right" && page && !active.matches(PINNED_BAR)) toBar(active);
    };

    // A layer opened or closed: move the selection into it, or back where it came from.
    let frame = 0;
    const syncScope = () => {
      frame = 0;
      const next = currentTvScope();
      if (next.matches(SELF_DRIVEN)) {
        scope = next;
        return;
      }
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (next !== scope) {
        const previous = scope;
        scope = next;
        if (previous.matches(SELF_DRIVEN)) {
          // The list gives the selection back to its own button.
          if (!active || active === document.body || !next.contains(active)) focusDefault(next);
        } else if (previous.isConnected) {
          // A layer opened on top: remember where to come back to.
          if (active && active !== document.body && previous.contains(active)) returnFocus.set(next, active);
          focusDefault(next);
        } else {
          // The layer closed: return to the element that opened it.
          const back = returnFocus.get(previous);
          if (back && back.isConnected && next.contains(back) && isUsable(back)) focusElement(back);
          else focusDefault(next);
        }
        return;
      }
      if (!active || active === document.body || !active.isConnected || !scope.contains(active)) focusDefault(scope);
    };
    const lockAllFields = () => {
      document.querySelectorAll<HTMLElement>("input, textarea").forEach(el => {
        if (isTextField(el)) lockField(el);
      });
    };
    const observer = new MutationObserver(() => {
      lockAllFields();
      if (!frame) frame = requestAnimationFrame(syncScope);
    });
    // A field that takes the selection by itself (search box of a list) keeps its keyboard closed too.
    const onFocusIn = (event: FocusEvent) => {
      if (refocusing) {
        event.stopImmediatePropagation();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (isTextField(target)) lockField(target);
    };
    // The selection leaves the field being typed in: it locks again
    const onFocusOut = (event: FocusEvent) => {
      if (refocusing) {
        event.stopImmediatePropagation();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (isTextField(target) && target === editing) closeField(target, "focusout");
    };
    observer.observe(document.body, { childList: true, subtree: true });

    // Most televisions have no web browser: show the address instead of opening it.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null;
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      toast(link.href.replace(/^https?:\/\//, "").replace(/\/$/, ""), { duration: 12000 });
    };

    // Android's own OK signal, for WebViews that never pass OK on a text field to the page
    let disposed = false;
    let nativeOk: { remove: () => void } | null = null;
    if (Capacitor.isNativePlatform()) {
      RadioAutoPlugin.addListener("tvOk", () => {
        const active = document.activeElement;
        if (!isTextField(active) || !canType(active)) return;
        const action = okAction({ locked: isLocked(active), source: "native", sinceChange: sinceChange(active) });
        if (action === "unlock") openField(active, "ok-native", onEntryFail);
        else if (action === "show") reopenField(active, onEntryFail);
      })
        .then(handle => {
          if (disposed) handle.remove();
          else nativeOk = handle;
        })
        .catch(() => {});
    }

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("focusout", onFocusOut, true);
    lockAllFields();
    syncScope();
    return () => {
      disposed = true;
      nativeOk?.remove();
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("focusout", onFocusOut, true);
      editing = null;
      document.querySelectorAll<HTMLElement>(`[${LOCKED}]`).forEach(el => {
        if (isTextField(el)) unlockField(el);
      });
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled]);
}
