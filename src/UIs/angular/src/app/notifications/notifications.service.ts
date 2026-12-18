import { Injectable, inject, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Subscription, firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";

export interface Inbox { items: { id: string; title: string; body: string; messageType: string; jsonPayload: string | null; createdAt: string; readAt: string | null }[]; total: number; unreadCount: number; }
@Injectable({ providedIn: "root" })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.ResourceServer.Endpoint + "notifications/";
  readonly unreadCount = signal(0);
  private request?: Subscription;
  private countVersion = 0;
  private loadingInbox = false;

  cancelRefresh() {
    this.request?.unsubscribe();
    this.request = undefined;
  }

  refreshCount(fromTimer = false) {
    if (fromTimer && (this.loadingInbox || (this.request && !this.request.closed))) {
      return;
    }
    this.cancelRefresh();
    this.countVersion++;
    this.request = this.http.get<{ unreadCount: number }>(this.url + "unread-count").subscribe({
      next: result => this.unreadCount.set(result.unreadCount),
      error: () => {
        // Preserve the last count on temporary connection failures.
      },
    });
  }

  async load(page: number) {
    // Inbox responses also supply the count, so a manual reload supersedes a poll.
    this.cancelRefresh();
    const version = ++this.countVersion;
    this.loadingInbox = true;
    try {
      const result = await firstValueFrom(this.http.get<Inbox>(this.url + `inbox?page=${page}`));
      if (version === this.countVersion) {
        this.unreadCount.set(result.unreadCount);
      }
      return result;
    } finally {
      this.loadingInbox = false;
    }
  }

  async markRead(id: string) {
    await firstValueFrom(this.http.put(this.url + `inbox/${id}/read`, {}));
  }
}
