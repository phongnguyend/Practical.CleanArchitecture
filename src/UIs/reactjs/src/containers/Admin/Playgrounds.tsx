import { NavLink, Outlet } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Playgrounds() {
  return (
    <>
      <nav aria-label="Playground sections" className="nav nav-tabs mb-3">
        <NavLink to="/admin/playgrounds/notification" className="nav-link">
          <ActionIcon action="notification" /> Notifications
        </NavLink>
        <NavLink to="/admin/playgrounds/media" className="nav-link">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="13" height="14" rx="2"/><path d="M15 10l7-4v12l-7-4"/></svg> Media
        </NavLink>
        <NavLink to="/admin/playgrounds/location" className="nav-link">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg> Location
        </NavLink>
      </nav>
      <Outlet />
    </>
  );
}
