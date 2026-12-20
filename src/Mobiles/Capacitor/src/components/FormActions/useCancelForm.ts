import { useNavigate } from "react-router-dom";
import { confirmModal } from "../Modal/modalRuntime";

export function useCancelForm(dirty: boolean, to: string) {
  const navigate = useNavigate();
  async function cancel() {
    if (
      dirty &&
      !(await confirmModal("Discard unsaved changes?", {
        title: "Confirm",
        confirmText: "Confirm",
      }))
    ) {
      return;
    }
    navigate(to);
  }
  return cancel;
}
