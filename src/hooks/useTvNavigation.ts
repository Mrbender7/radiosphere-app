import { useEffect } from "react";
import { toast } from "sonner";
import { pickNeighbor, type TvDirection, type TvRect } from "@/lib/tvFocus";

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
  return style.visibility !== "hidden" && style.pointerEvents !== "none";
}

/** A control nested in another one (the heart on a station card) is skipped: one stop per card. */
export function tvFocusables(scope: ParentNode): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    el => isUsable(el) && !el.parentElement?.closest(FOCUSABLE),
  );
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

function focusElement(el: HTMLElement) {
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
    if (["text", "search", "email", "url", "number", "password", "tel"].includes(el.type)) {
      return horizontal && el.value.length > 0;
    }
  }
  return el instanceof HTMLTextAreaElement;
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
export function useTvNavigation(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    let scope = currentTvScope();
    const returnFocus = new WeakMap<HTMLElement, HTMLElement>();

    const onKeyDown = (event: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[event.key];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!direction) {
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
      const candidates = tvFocusables(area).filter(el => el !== active);
      const index = pickNeighbor(rectOf(active), candidates.map(rectOf), direction);
      if (index >= 0) focusElement(candidates[index]);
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
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(syncScope);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Most televisions have no web browser: show the address instead of opening it.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null;
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      toast(link.href.replace(/^https?:\/\//, "").replace(/\/$/, ""), { duration: 12000 });
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("click", onClick, true);
    syncScope();
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("click", onClick, true);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled]);
}
