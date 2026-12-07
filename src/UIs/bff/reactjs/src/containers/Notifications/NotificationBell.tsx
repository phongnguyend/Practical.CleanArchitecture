"use client";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import { notificationApi } from "./api";

export default function NotificationBell() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const { data } = await notificationApi.get<{ unreadCount: number }>("unread-count");
        if (active) {
          setCount(data.unreadCount);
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
  return <Link to="/notifications" className="btn btn-outline-secondary position-relative" aria-label="Notifications" title={`${count} unread notifications`}>
    <ActionIcon action="notification" />
    {count > 0 && <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" aria-label={`${count} unread notifications`}>{count > 99 ? "99+" : count}</span>}
  </Link>;
}
