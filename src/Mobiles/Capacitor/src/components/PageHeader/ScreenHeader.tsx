import { Link, useOutletContext } from "react-router-dom";
import ActionIcon from "../ActionIcon/ActionIcon";

export default function ScreenHeader({ title, back, backLabel = "Back", onRefresh, refreshLabel = "Refresh", busy }: {
  title: string;
  back?: () => void;
  backLabel?: string;
  onRefresh?: () => unknown;
  refreshLabel?: string;
  busy?: boolean;
}) {
  const parent = useOutletContext<{ to: string; label: string } | null>();
  return (
    <div className="screen-heading">
      {back ? (
        <button className="btn btn-secondary screen-action" type="button" onClick={back} aria-label={backLabel} title={backLabel}>
          <ActionIcon action="back" />
        </button>
      ) : parent?.to && (
        <Link to={parent.to} replace className="btn btn-secondary screen-action" aria-label={"Back to " + parent.label} title={"Back to " + parent.label}>
          <ActionIcon action="back" />
        </Link>
      )}
      <h1>{title}</h1>
      {onRefresh && (
        <button className="btn btn-secondary screen-action" type="button" disabled={busy} onClick={() => void onRefresh()} aria-label={refreshLabel} title={refreshLabel}>
          <ActionIcon action="refresh" />
        </button>
      )}
    </div>
  );
}
