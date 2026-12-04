import type { ReactNode } from "react";
import ActionIcon, { type ActionIconName } from "../ActionIcon/ActionIcon";
import ActionGroup from "../ActionGroup/ActionGroup";
export default function PageHeader({
  title,
  icon,
  onRefresh,
  children,
  secondaryActions,
}: {
  title: string;
  icon: ActionIconName;
  onRefresh?: () => unknown;
  children?: ReactNode;
  secondaryActions?: ReactNode;
}) {
  return (
    <div className="card-header mobile-page-header">
      <div className="page-heading">
        <h1>
          <ActionIcon action={icon} />
          {title}
        </h1>
      </div>
      {(onRefresh || children) && (
        <ActionGroup>
          {onRefresh && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void onRefresh()}
            >
              <ActionIcon action="refresh" />
              <span>Refresh</span>
            </button>
          )}
          {children}
        </ActionGroup>
      )}
      {secondaryActions && <ActionGroup>{secondaryActions}</ActionGroup>}
    </div>
  );
}
