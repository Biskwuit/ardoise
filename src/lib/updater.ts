/**
 * In-app updater: checks the latest GitHub release of the repo in app.json (extra.updateRepo),
 * downloads its APK and hands it to Android's package installer.
 * Updates only install if they are signed with the same key as the installed app.
 */
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';

export const UPDATE_REPO = (Constants.expoConfig?.extra?.updateRepo as string | undefined) ?? 'Biskwuit/ardoise';

export type Update = {
  version: string;
  notes: string;
  apkUrl: string;
  size: number;
  publishedAt: string;
  pageUrl: string;
};

export const currentVersion = () => Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';

/** -1, 0 or 1. Accepts "v1.2.3", "1.2", "1.2.3-beta" (pre-release suffix ignored). */
export function compareVersions(a: string, b: string) {
  const parse = (v: string) => v.replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

type GhRelease = {
  tag_name: string;
  body?: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string;
  html_url: string;
  assets: { name: string; browser_download_url: string; size: number }[];
};

/** The latest release if it is newer than the installed app and has an APK, else null. */
export async function checkForUpdate(): Promise<Update | null> {
  const res = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (res.status === 404) return null; // no release published yet
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const r = (await res.json()) as GhRelease;
  const apk = r.assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  if (!apk || r.draft || compareVersions(r.tag_name, currentVersion()) <= 0) return null;
  return {
    version: r.tag_name.replace(/^v/i, ''),
    notes: (r.body ?? '').trim(),
    apkUrl: apk.browser_download_url,
    size: apk.size,
    publishedAt: r.published_at,
    pageUrl: r.html_url,
  };
}

/** Downloads the APK (progress 0..1) then opens the system installer. */
export async function downloadAndInstall(u: Update, onProgress: (p: number) => void) {
  if (Platform.OS !== 'android') throw new Error('Android only');
  const dest = `${FileSystem.cacheDirectory}ardoise-${u.version}.apk`;
  await FileSystem.deleteAsync(dest, { idempotent: true });
  const dl = FileSystem.createDownloadResumable(u.apkUrl, dest, {}, (p) => {
    const total = p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : u.size;
    if (total > 0) onProgress(Math.min(1, p.totalBytesWritten / total));
  });
  const out = await dl.downloadAsync();
  if (!out || out.status !== 200) throw new Error(`download ${out?.status ?? 'failed'}`);
  onProgress(1);
  const contentUri = await FileSystem.getContentUriAsync(out.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
}
