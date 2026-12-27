import { useSyncExternalStore } from "react";
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

// Keep every example readable if hydration is delayed or scripting is disabled.
export function useHydrated() {
  return useSyncExternalStore(subscribe, client, server);
}
