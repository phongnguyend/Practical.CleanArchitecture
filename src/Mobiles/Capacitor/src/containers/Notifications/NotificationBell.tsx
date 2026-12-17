"use client";

import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import { pushApi } from "../../core/push";
import "./NotificationBell.css";

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const data = await pushApi("unread-count");
        if (active) {
          setCount(data.unreadCount ?? 0);
        }
      } catch {
        // Keep the last known count during a temporary connection failure.
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30000);
    window.addEventListener("notifications-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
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
