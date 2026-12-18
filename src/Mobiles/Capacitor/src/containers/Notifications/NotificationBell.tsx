"use client";

import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import { pushApi } from "../../core/push";
import { recordRefresh, resetRefreshStatus } from "./refreshStatus";
import "./NotificationBell.css";

const unreadCountIntervalMs = 30_000;

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    let current: AbortController | undefined;
    async function refreshCount(fromTimer = false) {
      if (!active || (fromTimer && current)) {
        return;
      }
      current?.abort();
      const request = new AbortController();
      current = request;
      recordRefresh("Refreshing");
      try {
        const data = await pushApi("unread-count", "GET", undefined, request.signal);
        if (!request.signal.aborted) {
          recordRefresh("Refreshed");
          setCount(data.unreadCount ?? 0);
        }
      } catch {
        if (!request.signal.aborted) {
          recordRefresh("Failed");
        }
      } finally {
        if (current === request) {
          current = undefined;
        }
      }
    }
    const refresh = () => void refreshCount();
    queueMicrotask(refresh);
    const timer = window.setInterval(() => void refreshCount(true), unreadCountIntervalMs);
    window.addEventListener("notifications-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      resetRefreshStatus();
      current?.abort();
      window.clearInterval(timer);
      window.removeEventListener("notifications-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return <NavLink to="/notifications" aria-label="Notifications" title={`${count} unread notifications`}>
    <ActionIcon action="notification" className="" />Notifications
    {count > 0 && (
      <span
        className={`notification-count badge${count > 99 ? " notification-count-capped" : ""}`}
        aria-label={`${count} unread notifications`}
      >
        {count > 99 ? "99+" : count}
      </span>
    )}
  </NavLink>;
}
