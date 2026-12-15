import { useEffect, useRef } from "react";
import { consumeWidgetLaunch, RadioAutoPlugin } from "@/plugins/RadioAutoPlugin";
import { runWidgetLaunch, type WidgetLaunch, type WidgetLaunchHandlers } from "@/lib/widgetLaunch";

/** Stable subscription: player rerenders must not discard an already consumed native action. */
export function useAndroidWidgetLaunch(enabled: boolean, handlers: WidgetLaunchHandlers) {
  const latestHandlers = useRef(handlers);
  latestHandlers.current = handlers;

  useEffect(() => {
    if (!enabled) return;
    const android = !!(window as any).Capacitor?.isNativePlatform?.()
      && (window as any).Capacitor?.getPlatform?.() === "android";
    if (!android) return;
    let cancelled = false;
    let remove: (() => void) | undefined;
    const dispatch = (launch: WidgetLaunch) => {
      if (cancelled) return;
      void runWidgetLaunch(launch, latestHandlers.current).catch(error => {
        console.warn("[RadioSphereWidget] Playback action failed", error);
      });
    };
    // Subscribe before clearing the activity extra. Native retains onNewIntent events
    // received before this listener exists; the cold extra is a separate one-shot path.
    RadioAutoPlugin.addListener("widgetAction", dispatch).then(listener => {
      if (cancelled) { void listener.remove(); return; }
      remove = () => { void listener.remove(); };
      return consumeWidgetLaunch().then(dispatch);
    }).catch(error => console.warn("[RadioSphereWidget] Launch subscription failed", error));
    return () => { cancelled = true; remove?.(); };
  }, [enabled]);
}