import { Injectable, inject, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";

export interface Inbox { items: { id: string; title: string; body: string; messageType: string; jsonPayload: string | null; createdAt: string; readAt: string | null }[]; total: number; unreadCount: number; }
@Injectable({ providedIn: "root" })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.ResourceServer.Endpoint + "notifications/";
  readonly unreadCount = signal(0);
  async refreshCount() {
    try {
      const result = await firstValueFrom(this.http.get<{ unreadCount: number }>(this.url + "unread-count"));
      this.unreadCount.set(result.unreadCount);
    } catch {
      // Preserve the last count on temporary connection failures.
    }
  }
  async load(page: number) {
    const result = await firstValueFrom(this.http.get<Inbox>(this.url + `inbox?page=${page}`));
    this.unreadCount.set(result.unreadCount);
    return result;
  }
  async markRead(id: string) {
    await firstValueFrom(this.http.put(this.url + `inbox/${id}/read`, {}));
    await this.refreshCount();
  }
}
