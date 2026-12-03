export interface IAuditLogEntry {
  id: string;
  userName: string;
  action: string;
  createdDateTime: string;
  data: Record<string, unknown>;
  highLight: Record<string, boolean>;
  log: string;
}
