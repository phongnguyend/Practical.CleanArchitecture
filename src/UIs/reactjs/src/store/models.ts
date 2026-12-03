export interface Product {
  id: string;
  name: string;
  code: string;
  description: string;
  imageUrl: string;
  price: number;
  starRating: number;
}
export interface User {
  id: string;
  userName: string;
  email: string;
  phoneNumber: string;
  emailConfirmed: boolean;
  phoneNumberConfirmed: boolean;
  twoFactorEnabled: boolean;
  lockoutEnabled: boolean;
  accessFailedCount: number;
  lockoutEnd: string | null;
}
export interface ConfigurationEntry {
  id: string;
  groupId: string;
  key: string;
  value: string;
  description: string;
  isSensitive: boolean;
  updatedDateTime: string;
}
export interface StoredFile {
  id: string;
  name: string;
  fileName: string;
  description: string;
  size: number;
  uploadedTime: string;
}
export interface AuditLog {
  id: string;
  createdDateTime: string;
  userName: string;
  action: string;
  data: Record<string, string>;
  highLight: Record<string, boolean>;
}
