import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Modal from "../Modal/Modal";
import { toast } from "../Toast/toast";
import { mountModal } from "../Modal/modalRuntime";
import NotificationBell from "../../containers/Notifications/NotificationBell";
import { NavLink, useLocation } from "react-router-dom";
import { isAuthenticated, logout } from "../../containers/Auth/authService";
import { useCanOpen } from "../../permissions";
import ActionIcon from "../ActionIcon/ActionIcon";
import ThemeSwitcher from "../ThemeSwitcher/ThemeSwitcher";
const destinations = [
  ["/home", "Home", "home"],
  ["/products", "Products", "products"],
  ["/files", "Files", "files"],
  ["/users", "Users", "users"],
  ["/roles", "Roles", "roles"],
  ["/configurationgroups", "Configuration Groups", "settings"],
  ["/auditlogs", "Audit logs", "audit"],
  ["/admin", "Admin", "settings"],
] as const;
function Drawer({ close, signOut }: { close: () => void; signOut: () => void }) {
  const canOpen = useCanOpen();
  const layer = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => mountModal(layer.current!, panel.current!, close), [close]);
  return createPortal(
    <div ref={layer} className="drawer-layer">
      <aside ref={panel} className="mobile-drawer">
        <div className="drawer-heading">
          <h2 data-modal-title="">Menu</h2>
          <button className="btn" aria-label="Close menu" onClick={close}>&times;</button>
        </div>
        <nav aria-label="Main navigation" className="mobile-navigation">
          {destinations.filter(([path]) => canOpen(path)).map(([path, title, icon]) => (
            <NavLink className="nav-link" key={path} to={path} onClick={close}>
              <ActionIcon action={icon} />
              {title}
            </NavLink>
          ))}
        </nav>
        <div className="drawer-footer">
          <button className="btn btn-danger w-100" onClick={signOut}>
            <ActionIcon action="logout" />
            Sign out
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

export default function Nav() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    try {
      await logout();
    } catch {
      toast.error("Sign out failed. Please try again.");
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const location = useLocation();
  useEffect(close, [location, close]);
  useEffect(() => {
    if (open) {
      const trigger = toggle.current;
      return () => trigger?.focus({ preventScroll: true });
    }
  }, [open]);
  return (
    <div className="mobile-chrome">
      <header className="mobile-header">
        <span>CLASSIFIED ADS (Capacitor)</span>
        <div className="mobile-header-actions">
          <ThemeSwitcher />
        </div>
      </header>
      {isAuthenticated() && (
        <nav className="workspace-footer" aria-label="Quick navigation">
          <NavLink to="/home"><ActionIcon action="home" className="" />Home</NavLink>
          <NavLink to="/admin"><ActionIcon action="settings" className="" />Admin</NavLink>
          <NotificationBell />
          <button ref={toggle} type="button" aria-label="Open menu" aria-expanded={open}
            className={/^\/(home|admin|notifications)(\/|$)/.test(location.pathname) ? "" : "active"}
            onClick={() => setOpen(true)}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M3 6h18M3 12h18M3 18h18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Menu
          </button>
        </nav>
      )}
      {isAuthenticated() && open && (
        <Drawer close={close} signOut={() => {
          close();
          setConfirm(true);
        }} />
      )}
      <Modal
        show={confirm}
        onHide={() => {
          if (!busy) {
            setConfirm(false);
          }
        }}
      >
        <Modal.Header>
          <Modal.Title>Confirm action</Modal.Title>
        </Modal.Header>
        <Modal.Body>Sign out of this device?</Modal.Body>
        <Modal.Footer>
          <button
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            <ActionIcon action="cancel" />
            Cancel
          </button>
          <button
            className="btn btn-danger"
            disabled={busy}
            onClick={() => void signOut()}
          >
            <ActionIcon action="logout" />
            Confirm
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
