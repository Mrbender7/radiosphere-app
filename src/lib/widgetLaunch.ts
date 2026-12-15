import type { RadioStation } from "@/types/radio";

export interface WidgetLaunch {
  action: "" | "toggle_playback" | "open_alarm";
  stationId?: string;
  name?: string;
  streamUrl?: string;
  logo?: string;
  country?: string;
  tags?: string;
}

export interface WidgetLaunchHandlers {
  playStation: (station: RadioStation) => void | Promise<void>;
  togglePlayback: () => void;
  openAlarm: () => void;
  currentStation?: RadioStation | null;
}

/** Applies an Android widget launch once; an empty action is deliberately a no-op. */
export async function runWidgetLaunch(
  launch: WidgetLaunch,
  handlers: WidgetLaunchHandlers,
): Promise<void> {
  if (launch.action === "open_alarm") {
    handlers.openAlarm();
    return;
  }
  if (launch.action !== "toggle_playback") return;
  if (handlers.currentStation && (!launch.streamUrl || handlers.currentStation.streamUrl === launch.streamUrl)) {
    handlers.togglePlayback();
    return;
  }
  if (launch.streamUrl && launch.name) {
    await handlers.playStation({
      id: launch.stationId || launch.streamUrl,
      name: launch.name,
      streamUrl: launch.streamUrl,
      logo: launch.logo || "",
      country: launch.country || "",
      tags: launch.tags ? launch.tags.split(",").filter(Boolean) : [],
      countryCode: "",
      language: "",
      codec: "",
      bitrate: 0,
      votes: 0,
      homepage: "",
    });
    return;
  }
  handlers.togglePlayback();
}
