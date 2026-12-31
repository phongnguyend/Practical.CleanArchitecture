import { config } from "../core/config/environment";

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  // AuthSession listens for these URLs. Routing them through [section] would
  // mount another workspace before the token exchange has completed.
  const [target] = path.split(/[?#]/, 1);
  if (target === config.redirect || target === config.logoutRedirect) {
    return null;
  }
  return path;
}
