import axios from "axios";
import env from "../environments";
import addAuthInterceptors from "./auth/authInterceptors";

export const notificationApi = axios.create({ baseURL: env.ResourceServer.Endpoint + "notifications/" });
addAuthInterceptors(notificationApi);
export type Inbox = { items: { id: string; title: string; body: string; messageType: string; jsonPayload: string | null; createdAt: string; readAt: string | null }[]; total: number; unreadCount: number };
export function notificationsChanged() {
  window.dispatchEvent(new Event("notifications-changed"));
}
