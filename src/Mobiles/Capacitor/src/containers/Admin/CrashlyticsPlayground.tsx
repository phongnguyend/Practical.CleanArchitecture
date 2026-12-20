import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { useState } from "react";
import Modal from "../../components/Modal/Modal";
import { crashForCrashlyticsTest, crashlyticsAvailable, recordCrashlyticsTest } from "../../core/diagnostics/crashlytics";

export default function CrashlyticsPlayground() {
  const available = crashlyticsAvailable();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function run(crash: boolean) {
    setConfirm(false);
    setBusy(true);
    setStatus("");
    try {
      if (crash) {
        await crashForCrashlyticsTest();
      } else {
        await recordCrashlyticsTest();
        setStatus("Test report recorded locally. Check Firebase for delivery.");
      }
    } catch {
      setStatus(crash ? "Could not trigger the Crashlytics test crash." : "Could not record the Crashlytics test report.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <ScreenHeader title="Crashlytics" />
    {!available && <p>Crashlytics is not enabled for this build.</p>}
    <div className="action-group" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <p className="mb-1">Record a handled error while keeping the app open.</p>
      <button type="button" className="btn btn-primary" disabled={!available || busy} onClick={() => void run(false)}>Record non-fatal test report</button>
      <h2 className="h6 fw-semibold border-top pt-3 mt-3 mb-0">Test crash</h2>
      <p className="mb-1 text-body-secondary">This closes the app immediately. Reopen it to send the report.</p>
      <button type="button" className="btn btn-outline-danger" disabled={!available || busy} onClick={() => setConfirm(true)}>Trigger test crash</button>
    </div>
    {status && <p role="status">{status}</p>}
    <Modal show={confirm} onHide={() => setConfirm(false)}>
      <Modal.Header><Modal.Title id="confirm-test-crash">Trigger test crash</Modal.Title></Modal.Header>
      <Modal.Body>Crash this app now? Reopen it to send the test report.</Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Cancel</button>
        <button type="button" className="btn btn-danger" onClick={() => void run(true)}>Confirm crash</button>
      </Modal.Footer>
    </Modal>
  </>;
}
