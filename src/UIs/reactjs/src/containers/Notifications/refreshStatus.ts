import { useSyncExternalStore } from "react";

type RefreshStatus = {
  status: "Waiting" | "Refreshing" | "Refreshed" | "Failed";
  startedAt?: number;
  finishedAt?: number;
};

const initial: RefreshStatus = { status: "Waiting" };

function updated(current: RefreshStatus, status: Exclude<RefreshStatus["status"], "Waiting">): RefreshStatus {
  const at = Date.now();
  if (status === "Refreshing") {
    return { status, startedAt: at };
  }
  return { ...current, status, finishedAt: at };
}

let connectionStatus = "Disconnected";

export function setNotificationStatus(value: string) {
  connectionStatus = value;
  listeners.forEach(listener => listener());
}

export function useNotificationStatus() {
  return useSyncExternalStore(subscribe, () => connectionStatus, () => "Disconnected");
}

let snapshot = initial;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function recordRefresh(status: Exclude<RefreshStatus["status"], "Waiting">) {
  snapshot = updated(snapshot, status);
  listeners.forEach(listener => listener());
}

export function resetRefreshStatus() {
  snapshot = initial;
  listeners.forEach(listener => listener());
}

export function useRefreshStatus() {
  return useSyncExternalStore(subscribe, () => snapshot, () => initial);
}

export function timestamp(at?: number) {
  return at == null ? undefined : new Date(at).toISOString().replace("T", " ").replace("Z", " UTC");
}

export function timeAgo(now: number, at?: number, fallback = "Not yet") {
  if (at == null) {
    return fallback;
  }
  const seconds = Math.floor(Math.abs(now - at) / 1000);
  const unit = seconds < 60 ? "second" : seconds < 3600 ? "minute" : seconds < 86400 ? "hour" : "day";
  const value = Math.floor(seconds / { second: 1, minute: 60, hour: 3600, day: 86400 }[unit]);
  const duration = `${value} ${unit}${value === 1 ? "" : "s"}`;
  return at > now && seconds > 0 ? `in ${duration}` : `${duration} ago`;
}
