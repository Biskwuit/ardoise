/**
 * Profile photos stored on the device. PRONOTE photo URLs only work while the
 * session that produced them is alive, so we download the picture once and
 * keep a local copy, the same way as a photo picked from the gallery.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { withSession } from '@/pronote/session';
import { type StoredAccount, useAccounts } from '@/store/accounts';

const dir = () => {
  const d = new Directory(Paths.document, 'avatars');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};

/** The photo to show for an account: custom/downloaded first, then PRONOTE's URL. */
export const avatarOf = (a?: StoredAccount | null) => a?.customAvatar ?? a?.avatarUrl;

function removeOld(accountId: string) {
  const old = useAccounts.getState().accounts.find((a) => a.id === accountId)?.customAvatar;
  if (!old) return;
  try {
    const f = new File(old);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

/** Opens the gallery with a square crop; returns false if the user cancelled. */
export async function pickAvatar(accountId: string) {
  // Android 13+ uses the system photo picker, which needs no permission.
  if (Platform.OS === 'ios') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('permission');
  }
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
  if (res.canceled || !res.assets[0]) return false;
  const dest = new File(dir(), `${accountId}-${Date.now()}.jpg`);
  await new File(res.assets[0].uri).copy(dest);
  removeOld(accountId);
  useAccounts.getState().update(accountId, { customAvatar: dest.uri });
  return true;
}

/** Downloads the PRONOTE profile photo through a live session; returns false if PRONOTE has none. */
export async function loadPronoteAvatar(accountId: string) {
  const url = await withSession(accountId, async (s) => s.userResource.profilePicture?.url);
  if (!url) return false;
  const dest = new File(dir(), `${accountId}-pronote-${Date.now()}.jpg`);
  await File.downloadFileAsync(url, dest);
  removeOld(accountId);
  useAccounts.getState().update(accountId, { customAvatar: dest.uri, avatarUrl: url });
  return true;
}

export function clearAvatar(accountId: string) {
  removeOld(accountId);
  useAccounts.getState().update(accountId, { customAvatar: undefined });
}
