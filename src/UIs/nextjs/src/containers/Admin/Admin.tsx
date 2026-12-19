"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Admin({ children }: { children: ReactNode }) {
  const diagnostics = usePathname() === "/admin/diagnostics";
  return (
    <section className="card">
      <div className="card-body">
        <nav aria-label="Admin sections" className="nav nav-tabs mb-3">
          <Link href="/admin/playgrounds" className={diagnostics ? "nav-link" : "nav-link active"} aria-current={diagnostics ? undefined : "page"}>
            <ActionIcon action="settings" /> Playgrounds
          </Link>
          <Link href="/admin/diagnostics" className={diagnostics ? "nav-link active" : "nav-link"} aria-current={diagnostics ? "page" : undefined}>
            <ActionIcon action="history" /> Diagnostics
          </Link>
        </nav>
        {children}
      </div>
    </section>
  );
}
