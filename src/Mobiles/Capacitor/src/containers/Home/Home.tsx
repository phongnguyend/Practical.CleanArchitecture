import { biometricEnabled, biometricSupported } from "../../core/auth/biometric-store";
import { enableBiometrics, disableBiometrics, unlockSession, lockSession } from "../Auth/authService";
import { useEffect, useState } from "react";
import { isAuthenticated, login } from "../Auth/authService";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import { openExternal } from "../../core/files/native-files";
export default function Home() {
  const [now, setNow] = useState(new Date());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const authenticate = async () => {
    setBusy(true);
    setError("");
    try {
      await login();
    } catch {
      setError("Authentication did not complete. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const biometricAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError("Biometric authentication did not complete. Try again or sign in with Identity Server.");
    } finally {
      setBusy(false);
    }
  };
  if (!isAuthenticated()) {
    return (
      <section className="signed-out">
        <h1>{biometricEnabled() ? "Workspace locked" : "Your workspace, anywhere."}</h1>
        {biometricEnabled() && <button className="btn btn-primary" disabled={busy}
          onClick={() => void biometricAction(unlockSession)}><ActionIcon action="key" />Unlock with biometrics</button>}
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={() => void authenticate()}
        >
          <ActionIcon action="login" />
          Sign in
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    );
  }
  return (
    <div className="home-actions">
      <section className="card">
        <div className="card-body">
          <h1>Welcome to Classified Ads</h1>
          <p>Capacitor &middot; {now.toLocaleString("en-US")}</p>
          <p>Developed by Phong Nguyen &middot; @phongnguyend</p>
          <button
            className="btn btn-secondary w-100"
            onClick={() =>
              void openExternal(
                "https://github.com/phongnguyend/Practical.CleanArchitecture",
              )
            }
          >
            <ActionIcon action="external" />
            Practical.CleanArchitecture
          </button>
        </div>
      </section>
      {biometricSupported() && <button className="btn btn-secondary" disabled={busy}
        onClick={() => void biometricAction(biometricEnabled() ? disableBiometrics : enableBiometrics)}>
        <ActionIcon action="key" />{biometricEnabled() ? "Disable biometric login" : "Enable biometric login"}
      </button>}
      {biometricEnabled() && <button className="btn btn-secondary" onClick={lockSession}><ActionIcon action="key" />Lock app</button>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
