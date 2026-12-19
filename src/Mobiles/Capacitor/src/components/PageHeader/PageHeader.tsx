import type { ReactNode } from "react";
import ScreenHeader from "./ScreenHeader";
import ActionGroup from "../ActionGroup/ActionGroup";
export default function PageHeader({
  title,
  back,
  backLabel,
  onRefresh,
  children,
  secondaryActions,
}: {
  title: string;
  back?: () => void;
  backLabel?: string;
  onRefresh?: () => unknown;
  children?: ReactNode;
  secondaryActions?: ReactNode;
}) {
  return (
    <div className="card-header mobile-page-header">
      <ScreenHeader title={title} back={back} backLabel={backLabel} onRefresh={onRefresh} />
      {children && <div className="floating-create">{children}</div>}
      {secondaryActions && <ActionGroup>{secondaryActions}</ActionGroup>}
    </div>
  );
}
