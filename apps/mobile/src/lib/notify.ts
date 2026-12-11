import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function ensurePermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Phones don't let apps see which other app is open, so drift on mobile = the user
 * left Twin during a session. We schedule one gentle nudge; it's cancelled if they come back.
 */
export async function scheduleDriftNudge(step: string, afterSec = 90): Promise<string | null> {
  if (!(await ensurePermission())) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title: "Twin is holding your place", body: `Back to: ${step}` },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: afterSec },
  });
}

export async function scheduleTimeUp(sec: number): Promise<string | null> {
  if (!(await ensurePermission()) || sec <= 0) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title: "Time's up", body: "Keep going or wrap up?" },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: sec },
  });
}

export const cancel = (id: string | null) => (id ? Notifications.cancelScheduledNotificationAsync(id) : Promise.resolve());
