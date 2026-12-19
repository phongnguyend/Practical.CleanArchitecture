"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Playgrounds({ children }: { children: ReactNode }) {
  const path = usePathname();
  const media = path === "/admin/playgrounds/media";
  const location = path === "/admin/playgrounds/location";
  return (
    <>
      <nav aria-label="Playground sections" className="nav nav-tabs mb-3">
        <Link href="/admin/playgrounds/notification" className={media || location ? "nav-link" : "nav-link active"} aria-current={media || location ? undefined : "page"}>
          <ActionIcon action="notification" /> Notifications
        </Link>
        <Link href="/admin/playgrounds/media" className={media ? "nav-link active" : "nav-link"} aria-current={media ? "page" : undefined}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="13" height="14" rx="2"/><path d="M15 10l7-4v12l-7-4"/></svg> Media
        </Link>
        <Link href="/admin/playgrounds/location" className={location ? "nav-link active" : "nav-link"} aria-current={location ? "page" : undefined}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg> Location
        </Link>
      </nav>
      {children}
    </>
  );
}
