import { useSyncExternalStore } from 'react';

const neverChanges = () => () => {};

/** Always true on iPhone. On web it is false while the server's first render is on screen. */
export function useIsClient() {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false
  );
}
