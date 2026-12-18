import { NavLink, Outlet } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Playgrounds() {
  return (
    <>
      <nav aria-label="Playground sections" className="nav nav-tabs mb-3">
        <NavLink to="/admin/playgrounds/notification" className="nav-link">
          <ActionIcon action="notification" /> Notifications
        </NavLink>
      </nav>
      <Outlet />
    </>
  );
}
