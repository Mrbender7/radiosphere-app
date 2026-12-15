import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const script = readFileSync("radiosphere_v1_8_2.ps1", "utf8");
const playbackWidget = readFileSync("android-auto/RadioWidgetProvider.java", "utf8");
const alarmWidget = readFileSync("android-auto/AlarmWidgetProvider.java", "utf8");
const playbackService = readFileSync("android-auto/RadioBrowserService.java", "utf8");

describe("Android home-screen widget packaging", () => {
  it("copies both checked-in providers and declares their layouts and receivers", () => {
    expect(script).toContain('$WidgetSrc = "android-auto/RadioWidgetProvider.java"');
    expect(script).toContain('"AlarmWidgetProvider.java"');
    expect(script).toContain('android:name=".AlarmWidgetProvider"');
    expect(script).toContain('android:resource="@xml/widget_alarm_info"');
    expect(script).toContain('$LayoutDir/widget_alarm_layout.xml');
  });

  it("renders playback state when Android redraws and feeds it from the playback service", () => {
    expect(playbackWidget).toContain("public void onUpdate");
    expect(playbackWidget).toContain("setOnClickPendingIntent(R.id.widget_play_pause");
    expect(playbackService).toContain("RadioWidgetProvider.updateWidget(this, stationName, isPlaying, null)");
    expect(playbackService).toContain("RadioWidgetProvider.updateWidget(this, name, isPlaying, artwork)");
  });

  it("opens the app for a cold playback tap instead of dropping the action", () => {
    expect(playbackWidget).toContain("launchApp(context, ACTION_TOGGLE_PLAYBACK)");
    expect(playbackWidget).toContain("EXTRA_WIDGET_ACTION");
    expect(playbackWidget).toContain("PendingIntent.getActivity(context, 1101, toggle");
    expect(playbackWidget).not.toContain("PendingIntent.getBroadcast");
    expect(playbackWidget).not.toContain("plugin.notifyToggleFromNotification()");
  });

  it("delivers a warm alarm-widget tap through MainActivity without reloading the app", () => {
    expect(script).toContain("public void onNewIntent(android.content.Intent intent)");
    expect(script).toContain("RadioAutoPlugin.onWidgetIntent(intent);");
    const plugin = readFileSync("android-auto/RadioAutoPlugin.java", "utf8");
    expect(plugin).toContain('notifyListeners("widgetAction", data, true)');
    expect(plugin).toContain('plugin.widgetLaunchData(action)');
    expect(plugin).toContain('call.resolve(widgetLaunchData(action))');
    expect(plugin).toContain('putString("last_station_json", station.toString())');
  });

  it("saves disabled-alarm edits without enabling or scheduling anything", () => {
    const plugin = readFileSync("android-auto/AlarmPlugin.java", "utf8");
    const method = plugin.slice(plugin.indexOf("public void saveSettings"), plugin.indexOf("private void writeSettings"));
    expect(method).toContain("writeSettings(call, ed, streamUrl)");
    expect(method).toContain("AlarmWidgetProvider.updateWidgets");
    expect(method).not.toContain("AlarmReceiver.arm");
    expect(method).not.toContain("KEY_ENABLED");
  });

  it("uses only AlarmReceiver for the alarm schedule and respects the Premium mirror", () => {
    expect(alarmWidget).toContain("AlarmReceiver.arm(context)");
    expect(alarmWidget).toContain("AlarmReceiver.cancelAll(context)");
    expect(alarmWidget).toContain("AlarmReceiver.KEY_PREMIUM");
    expect(alarmWidget).not.toContain("AlarmManager");
  });
});
