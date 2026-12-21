import { Injectable, inject, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Subscription, firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";

export interface Inbox { items: { id: string; title: string; body: string; messageType: string; jsonPayload: string | null; createdAt: string; readAt: string | null }[]; total: number; unreadCount: number; }
type RefreshStatus = {
  status: "Waiting" | "Refreshing" | "Refreshed" | "Failed";
  startedAt?: number;
  finishedAt?: number;
};

const initial: RefreshStatus = { status: "Waiting" };

function updated(current: RefreshStatus, status: Exclude<RefreshStatus["status"], "Waiting">): RefreshStatus {
  const at = Date.now();
  if (status === "Refreshing") {
    return { status, startedAt: at };
  }
  return { ...current, status, finishedAt: at };
}

@Injectable({ providedIn: "root" })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.ResourceServer.Endpoint + "notifications/";
  readonly unreadCount = signal(0);
  readonly signalRStatus = signal("Disconnected");
  readonly refreshStatus = signal(initial);

  private record(status: Exclude<RefreshStatus["status"], "Waiting">) {
    this.refreshStatus.update(current => updated(current, status));
  }

  private request?: Subscription;
  private countVersion = 0;
  private loadingInbox = false;

  reset() {
    this.cancelRefresh();
    this.countVersion++;
    this.unreadCount.set(0);
    this.refreshStatus.set(initial);
  }

  private cancelRefresh() {
    this.request?.unsubscribe();
    this.request = undefined;
  }

  refreshCount(fromTimer = false) {
    if (fromTimer && (this.loadingInbox || (this.request && !this.request.closed))) {
      return;
    }
    this.cancelRefresh();
    this.countVersion++;
    this.record("Refreshing");
    this.request = this.http.get<{ unreadCount: number }>(this.url + "unread-count").subscribe({
      next: result => {
        this.unreadCount.set(result.unreadCount);
        this.record("Refreshed");
      },
      error: () => this.record("Failed"),
    });
  }

  async load(page: number) {
    // Inbox responses also supply the count, so a manual reload supersedes a poll.
    this.cancelRefresh();
    const version = ++this.countVersion;
    this.loadingInbox = true;
    this.record("Refreshing");
    try {
      const result = await firstValueFrom(this.http.get<Inbox>(this.url + `inbox?page=${page}`));
      if (version === this.countVersion) {
        this.unreadCount.set(result.unreadCount);
        this.record("Refreshed");
      }
      return result;
    } catch (error) {
      if (version === this.countVersion) {
        this.record("Failed");
      }
      throw error;
    } finally {
      this.loadingInbox = false;
    }
  }

  async markRead(id: string) {
    await firstValueFrom(this.http.put(this.url + `inbox/${id}/read`, {}));
  }
}

export function timestamp(at?: number) {
  return at == null ? undefined : new Date(at).toISOString().replace("T", " ").replace("Z", " UTC");
}

export function timeAgo(now: number, at?: number, fallback = "Not yet") {
  if (at == null) {
    return fallback;
  }
  const seconds = Math.floor(Math.abs(now - at) / 1000);
  const unit = seconds < 60 ? "second" : seconds < 3600 ? "minute" : seconds < 86400 ? "hour" : "day";
  const value = Math.floor(seconds / { second: 1, minute: 60, hour: 3600, day: 86400 }[unit]);
  const duration = `${value} ${unit}${value === 1 ? "" : "s"}`;
  return at > now && seconds > 0 ? `in ${duration}` : `${duration} ago`;
}
