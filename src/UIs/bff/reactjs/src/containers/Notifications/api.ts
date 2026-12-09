import axios from "axios";
import env from "../../environments";
import addAuthInterceptors from "../Auth/authInterceptors";

export const notificationApi = axios.create({ baseURL: env.ResourceServer.Endpoint + "notifications/" });
addAuthInterceptors(notificationApi);
export type NotificationMessage = { id: string; title: string; body: string; messageType: string; jsonPayload: string | null; createdAt: string; readAt: string | null };
export type Inbox = { items: NotificationMessage[]; total: number; unreadCount: number };
export function notificationsChanged() {
  window.dispatchEvent(new Event("notifications-changed"));
}
