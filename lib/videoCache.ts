// Exercise loops on disk: the first time a clip plays it streams from the CDN and
// downloads in the background; after that it plays from the device, so a workout
// doesn't spend data or wait on the network. Files live in the cache directory,
// which iOS may clear when space runs low; they're downloaded again if so.
import { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system';

const DIR = `${FileSystem.cacheDirectory ?? ''}exercise-loops/`;
const pending = new Map<string, Promise<void>>();

/** Stable file name for a URL: the storage path's last segment is already unique. */
export const cacheFileFor = (url: string) => DIR + decodeURIComponent(url.split('?')[0].split('/').pop() ?? 'loop.mp4');

async function download(url: string, file: string) {
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  // Download to a temp name and move, so a half-written file is never played.
  const tmp = `${file}.part`;
  const res = await FileSystem.downloadAsync(url, tmp);
  if (res.status !== 200) {
    await FileSystem.deleteAsync(tmp, { idempotent: true });
    return;
  }
  await FileSystem.moveAsync({ from: tmp, to: file });
}

/** The local file when cached, else the remote URL (and starts caching it). */
export function useCachedVideo(url: string | undefined): string | undefined {
  const [source, setSource] = useState<string | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    setSource(undefined);
    if (!url) return;
    const file = cacheFileFor(url);
    FileSystem.getInfoAsync(file)
      .then((info) => {
        if (!alive) return;
        if (info.exists) return setSource(file);
        setSource(url);
        if (!pending.has(url)) {
          pending.set(
            url,
            download(url, file)
              .catch(() => {})
              .finally(() => pending.delete(url))
          );
        }
      })
      .catch(() => alive && setSource(url));
    return () => {
      alive = false;
    };
  }, [url]);
  return source;
}
