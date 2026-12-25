export const PermissionKeys = {
  GetAuditLogs: "GetAuditLogs",
  GetConfigurationEntries: "GetConfigurationEntries",
  GetFiles: "GetFiles",
  GetProducts: "GetProducts",
  GetRoles: "GetRoles",
  GetUsers: "GetUsers",
} as const;

export type PermissionKey = (typeof PermissionKeys)[keyof typeof PermissionKeys];
