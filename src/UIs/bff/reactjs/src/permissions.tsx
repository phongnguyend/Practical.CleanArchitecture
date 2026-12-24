import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { isAuthenticated } from "./containers/Auth/authService";
import api from "./containers/Roles/axios";
import { PermissionKeys, type PermissionKey } from "./permissionKeys";
import env from "./environments";

const sections: Record<string, PermissionKey> = {
  "products/detail": PermissionKeys.GetProduct,
  "users/detail": PermissionKeys.GetUser,
  "roles/detail": PermissionKeys.GetRole,
  "products/add": PermissionKeys.AddProduct,
  "products/edit": PermissionKeys.UpdateProduct,
  "users/add": PermissionKeys.AddUser,
  "users/edit": PermissionKeys.UpdateUser,
  "files/upload": PermissionKeys.UploadFile,
  "files/edit": PermissionKeys.UpdateFile,
  configurationgroups: PermissionKeys.GetConfigurationEntries,
  files: PermissionKeys.GetFiles,
  users: PermissionKeys.GetUsers,
  roles: PermissionKeys.GetRoles,
  products: PermissionKeys.GetProducts,
  auditlogs: PermissionKeys.GetAuditLogs,
};

type Access = { keys: Set<string>; failed?: boolean };
const Permissions = createContext<Access | null>(null);

export function PermissionProvider({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  return signedIn ? <SignedInPermissions>{children}</SignedInPermissions> : children;
}

function SignedInPermissions({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<Access | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api.get<{ key: string }[]>("me/permissions", {
      baseURL: env.ResourceServer.Endpoint,
      signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) {
        setAccess({ keys: new Set(data.map(grant => grant.key)) });
      }
    }).catch(() => {
      if (!controller.signal.aborted) {
        setAccess({ keys: new Set(), failed: true });
      }
    });
    return () => controller.abort();
  }, []);

  return <Permissions.Provider value={access}>
    {access?.failed && <div role="alert">Unable to load permissions. Please reload to try again.</div>}
    {children}
  </Permissions.Provider>;
}

function requiredPermission(path: string) {
  const [, section = "", action] = path.toLowerCase().split("/");
  if (action) {
    return sections[section + "/" + action] ?? sections[section + "/detail"] ?? sections[section];
  }
  return sections[section];
}

export function useCanOpen() {
  const access = useContext(Permissions);
  return (path: string) => {
    const key = requiredPermission(path);
    return !key || !!access?.keys.has(key);
  };
}

export function SectionGuard({ children }: { children: ReactNode }) {
  const path = useLocation().pathname;
  const access = useContext(Permissions);
  const canOpen = useCanOpen();
  if (!isAuthenticated() || canOpen(path)) {
    return children;
  }
  if (!access) {
    return <p role="status">Checking permissions...</p>;
  }
  return access.failed ? null : <p role="alert">You do not have permission to view this section.</p>;
}
