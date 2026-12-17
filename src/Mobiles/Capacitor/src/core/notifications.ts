import { useSyncExternalStore } from "react";

let status = "Disconnected";
const listeners = new Set<() => void>();

export function setNotificationStatus(value: string) {
  status = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNotificationStatus() {
  return useSyncExternalStore(subscribe, () => status);
}
