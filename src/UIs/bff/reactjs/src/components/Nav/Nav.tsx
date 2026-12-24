import { NavLink } from "react-router-dom";

import { isAuthenticated, logout } from "../../containers/Auth/authService";
import classes from "./Nav.module.css";
import { useCanOpen } from "../../permissions";
import ActionIcon from "../ActionIcon/ActionIcon";
import NotificationBell from "../../containers/Notifications/NotificationBell";
import ThemeSwitcher from "../ThemeSwitcher/ThemeSwitcher";

const Nav = () => {
  const canOpen = useCanOpen();
  const pageTitle = "ClassifiedAds.React";
  return (
    <nav
      aria-label="Main navigation"
      className={"navbar navbar-expand bg-body " + classes.Nav}
    >
      <div className={classes.Header}>
        <a className="navbar-brand" href="/">
          {pageTitle}
        </a>
        <div className="d-flex align-items-center gap-2 ms-auto flex-shrink-0">
          {!isAuthenticated() ? <a className="nav-link" href="/login"><ActionIcon action="login" /> Login</a> : null}
          {isAuthenticated() ? <a className="nav-link" onClick={async event => {
            event.preventDefault();
            await (await import("../../web-push")).stopBrowserPush();
            logout();
            window.location.assign("/logout");
          }} href="/logout"><ActionIcon action="logout" /> Logout</a> : null}
          {isAuthenticated() ? <NotificationBell /> : null}
          <ThemeSwitcher />
        </div>
      </div>
      <ul className={"nav nav-tabs flex-wrap " + classes.Tabs}>
        <li>
          <NavLink className="nav-link" to="/home">
            <ActionIcon action="home" /> Home
          </NavLink>
        </li>
        {canOpen("/configurationgroups") && (<li>
          <NavLink className="nav-link" to="/configurationgroups">
            <ActionIcon action="settings" /> Configuration Groups
          </NavLink>
        </li>)}
        {canOpen("/files") && (<li>
          <NavLink className="nav-link" to="/files">
            <ActionIcon action="files" /> Files
          </NavLink>
        </li>)}
        {canOpen("/products") && (<li>
          <NavLink className="nav-link" to="/products">
            <ActionIcon action="products" /> Products
          </NavLink>
        </li>)}
        {canOpen("/users") && (<li>
          <NavLink className="nav-link" to="/users">
            <ActionIcon action="users" /> Users
          </NavLink>
        </li>)}
        {canOpen("/roles") && (<li><NavLink className="nav-link" to="/roles"><ActionIcon action="roles" /> Roles</NavLink></li>)}
        {canOpen("/auditlogs") && (<li>
          <NavLink className="nav-link" to="/auditlogs">
            <ActionIcon action="audit" /> Audit Logs
          </NavLink>
        </li>)}

      <li><NavLink className="nav-link" to="/admin"><ActionIcon action="settings" /> Admin</NavLink></li>
      </ul>
    </nav>
  );
};

export default Nav;
