export const PermissionKeys = {
  GetAuditLogs: "GetAuditLogs",
  GetConfigurationEntries: "GetConfigurationEntries",
  GetFiles: "GetFiles",
  UploadFile: "UploadFile",
  UpdateFile: "UpdateFile",
  GetProducts: "GetProducts",
  GetProduct: "GetProduct",
  AddProduct: "AddProduct",
  UpdateProduct: "UpdateProduct",
  GetRoles: "GetRoles",
  GetRole: "GetRole",
  GetUsers: "GetUsers",
  GetUser: "GetUser",
  AddUser: "AddUser",
  UpdateUser: "UpdateUser",
} as const;

export type PermissionKey = (typeof PermissionKeys)[keyof typeof PermissionKeys];
