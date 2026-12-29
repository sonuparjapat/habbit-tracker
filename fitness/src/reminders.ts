/**
 * One friendly reminder a day, made by the phone itself (no internet, no server).
 * The phone's permission is asked only when the user switches the reminder on.
 */
import { Platform } from 'react-native';

const TEXTS = ['Your trainer is on the mat. Are you coming?', 'Ten minutes now, a better evening later.', 'A short workout still counts.', 'Keep your streak warm: move a little today.'];

/**
 * Switches the daily reminder to a time like "18:30", or off with null. Returns false when the phone does not allow it.
 * `names` are the workouts of my plan, Monday first; an empty one is a rest day.
 */
export async function setReminder(time: string | null, names: string[] = []): Promise<boolean> {
  if (Platform.OS === 'web') return !time;
  try {
    // loaded only when needed, so starting the app never touches notifications
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const N = require('expo-notifications') as typeof import('expo-notifications');
    await N.cancelAllScheduledNotificationsAsync();
    if (!time) return true;
    if (Platform.OS === 'android') await N.setNotificationChannelAsync('daily', { name: 'Daily reminder', importance: 4 });
    if (!(await N.getPermissionsAsync()).granted && !(await N.requestPermissionsAsync()).granted) return false;
    const [hour, minute] = time.split(':').map(Number);
    // one for each day of the week, so the words change
    for (let weekday = 1; weekday <= 7; weekday++) {
      const name = names[(weekday + 5) % 7]; // the phone starts its week on Sunday = 1
      const body = name ? `Today in your plan: ${name}. ${TEXTS[weekday % TEXTS.length]}` : names.some(Boolean) ? 'A rest day. Tick your habits, and take a walk if you like.' : TEXTS[weekday % TEXTS.length];
      await N.scheduleNotificationAsync({
        content: { title: name || !names.some(Boolean) ? 'Time to move' : 'Rest and recover', body },
        trigger: { type: N.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute, channelId: 'daily' },
      });
    }
    return true;
  } catch {
    return false;
  }
}
