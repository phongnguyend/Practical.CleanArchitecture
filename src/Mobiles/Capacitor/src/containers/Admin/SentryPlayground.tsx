import ScreenHeader from "../../components/PageHeader/ScreenHeader";
import { useState } from "react";
import Modal from "../../components/Modal/Modal";
import { crashForSentryTest, recordSentryTest, sentryAvailable } from "../../core/diagnostics/sentry";

export default function SentryPlayground() {
  const available = sentryAvailable();
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState(false);

  function run(crash: boolean) {
    setConfirm(false);
    setStatus("");
    try {
      if (crash) {
        crashForSentryTest();
      } else {
        recordSentryTest();
        setStatus("Test event recorded locally. Check Sentry for delivery.");
      }
    } catch {
      setStatus(crash ? "Could not trigger the Sentry test crash." : "Could not record the Sentry test event.");
    }
  }

  return <>
    <ScreenHeader title="Sentry" />
    {!available && <p>Sentry is not enabled for this build.</p>}
    <div className="action-group" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <p className="mb-1">Record a handled error while keeping the app open.</p>
      <button type="button" className="btn btn-primary" disabled={!available} onClick={() => run(false)}>Record non-fatal test event</button>
      <h2 className="h6 fw-semibold border-top pt-3 mt-3 mb-0">Test crash</h2>
      <p className="mb-1 text-body-secondary">This closes the app immediately. Reopen it to send the report.</p>
      <button type="button" className="btn btn-outline-danger" disabled={!available} onClick={() => setConfirm(true)}>Trigger test crash</button>
    </div>
    {status && <p role="status">{status}</p>}
    <Modal show={confirm} onHide={() => setConfirm(false)}>
      <Modal.Header><Modal.Title id="confirm-test-crash">Trigger test crash</Modal.Title></Modal.Header>
      <Modal.Body>Crash this app now? Reopen it to send the test report.</Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Cancel</button>
        <button type="button" className="btn btn-danger" onClick={() => run(true)}>Confirm crash</button>
      </Modal.Footer>
    </Modal>
  </>;
}
