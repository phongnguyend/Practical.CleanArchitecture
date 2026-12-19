import { NavLink, Outlet } from "react-router-dom";
import ActionIcon from "../../components/ActionIcon/ActionIcon";

export default function Admin() {
  return (
    <section className="card">
      <div className="card-body">
        <nav aria-label="Admin sections" className="nav nav-tabs mb-3">
          <NavLink to="/admin/playgrounds" className="nav-link">
            <ActionIcon action="settings" /> Playgrounds
          </NavLink>
          <NavLink to="/admin/diagnostics" className="nav-link">
            <ActionIcon action="history" /> Diagnostics
          </NavLink>
        </nav>
        <Outlet />
      </div>
    </section>
  );
}
