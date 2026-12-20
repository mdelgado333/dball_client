import { cacheFileFor } from '../videoCache';

it('caches each loop under its storage file name', () => {
  expect(cacheFileFor('https://x.supabase.co/storage/v1/object/public/images/exercise-loops/06b-pin-half-split.mp4')).toBe(
    'file:///cache/exercise-loops/06b-pin-half-split.mp4'
  );
});
