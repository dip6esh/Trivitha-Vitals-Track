import AsyncStorage from '@react-native-async-storage/async-storage';

// The last-seen data is kept on this phone so the app opens instantly, then refreshes.
// It belongs to one signed-in user, expires after 7 days and is removed on log out.
const PREFIX = 'trivitha-cache-v1:';
const MAX_AGE = 7 * 24 * 3600 * 1000;

export async function readCache<T>(uid: string, key: string): Promise<{ data: T; at: number } | null> {
  try {
    const s = await AsyncStorage.getItem(`${PREFIX}${uid}:${key}`);
    if (!s) return null;
    const v = JSON.parse(s);
    return Date.now() - v.at > MAX_AGE ? null : v;
  } catch { return null; }
}
export async function writeCache(uid: string, key: string, data: unknown) {
  try { await AsyncStorage.setItem(`${PREFIX}${uid}:${key}`, JSON.stringify({ data, at: Date.now() })); } catch {}
}
/** Removes everything Trivitha keeps on the phone. Unsent readings stay unless told otherwise. */
export async function wipeCache(opts: { keepOutbox?: boolean } = {}) {
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('trivitha-') && !(opts.keepOutbox && k.startsWith('trivitha-outbox:'))));
  } catch {}
}
export const isNetworkError = (e: { message?: string } | null) => !!e && /fetch|network|timeout|offline/i.test(e.message ?? '');
