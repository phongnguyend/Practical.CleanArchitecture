export interface IConfigurationEntry {
  groupId: string;
  id: string;
  key: string;
  value: string;
  description: string;
  isSensitive: boolean;
  createdDateTime: Date;
  updatedDateTime?: Date;
}
