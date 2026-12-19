import Link from "next/link";
import type { ReactNode } from "react";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Playgrounds({ children }: { children: ReactNode }) {
  return (
    <>
      <nav aria-label="Playground sections" className="nav nav-tabs mb-3">
        <Link href="/admin/playgrounds/notification" className="nav-link active" aria-current="page">
          <ActionIcon action="notification" /> Notifications
        </Link>
      </nav>
      {children}
    </>
  );
}
