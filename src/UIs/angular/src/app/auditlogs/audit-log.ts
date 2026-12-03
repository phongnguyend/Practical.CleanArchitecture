export interface IAuditLogEntry {
  userName: string;
  action: string;
  createdDateTime: Date;
  data: Record<string, unknown>;
  log: string;
  highLight: Record<string, boolean>;
}

export interface Paged<T> {
  totalItems: number;
  items: Array<T>;
}
