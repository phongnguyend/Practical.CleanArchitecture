import { messagesByDate } from "./messages-by-date";
import { Component, computed, OnInit, inject, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActionIconComponent } from "../shared/action-icon.component";
import { BrowserNotificationsComponent } from "./browser-notifications.component";
import { NotificationsService, Inbox } from "./notifications.service";

@Component({
  selector: "app-notifications",
  standalone: true,
  imports: [CommonModule, ActionIconComponent, BrowserNotificationsComponent],
  template: `<section class="card notification-inbox">
    <div class="card-header">
      <h1 class="mb-0"><app-action-icon action="notification" />Notifications</h1>
      <button class="btn btn-outline-secondary" [disabled]="busy()" (click)="refresh()"><app-action-icon action="refresh" />Refresh inbox</button>
    </div>
    <div class="card-body" [attr.aria-busy]="busy()">
      <app-browser-notifications />
      <div class="inbox-summary"><h2>Saved messages</h2><p>{{inbox().unreadCount}} unread notifications</p></div>
      @if (error()) { <p role="alert" class="text-danger">{{error()}}</p> }
      @if (!busy() && !error() && !inbox().items.length) { <p class="inbox-empty">No saved notifications yet.</p> }
      @for (group of days(); track group.day) {
        <h3 class="message-date">
          <strong>{{ group.label }}</strong>
          <span class="message-day">{{ group.day }}</span>
          <span class="message-count" aria-label="{{ group.messages.length }} messages on this page">{{ group.messages.length }}</span>
        </h3>
        @for (item of group.messages; track item.id) {
          <article [class.is-unread]="!item.readAt">
            <div class="d-flex align-items-center gap-2"><h2 class="h6 mb-0">{{item.title}}</h2>@if (!item.readAt) { <span class="badge bg-primary">Unread</span> }</div>
            <p class="my-2" style="white-space: pre-wrap; overflow-wrap: anywhere">{{item.body}}</p>
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <time class="text-body-secondary" [attr.datetime]="item.createdAt">{{item.localTime}}</time>
              @if (item.readAt) { <span>Read</span> } @else {
                <button class="btn btn-outline-primary" [disabled]="busy()" (click)="markRead(item.id)"><app-action-icon action="view" />Mark as read</button>
              }
            </div>
          </article>
        }
      }
      <div class="d-flex justify-content-center align-items-center gap-3 mt-3" aria-label="Notification pagination">
        <button class="btn btn-outline-secondary" [disabled]="busy() || page === 1" (click)="changePage(-1)">Previous</button>
        <span>Page {{page}} | {{inbox().total}} notifications</span>
        <button class="btn btn-outline-secondary" [disabled]="busy() || page * 20 >= inbox().total" (click)="changePage(1)">Next</button>
      </div>
    </div>
  </section>`,
})
export class NotificationsComponent implements OnInit {
  private readonly service = inject(NotificationsService);
  readonly inbox = signal<Inbox>({ items: [], total: 0, unreadCount: 0 });
  readonly days = computed(() => messagesByDate(this.inbox().items));
  readonly busy = signal(false);
  readonly error = signal("");
  page = 1;
  ngOnInit() {
    void this.refresh();
  }
  async refresh() {
    this.busy.set(true);
    try {
      this.inbox.set(await this.service.load(this.page));
      this.error.set("");
    } catch {
      this.error.set("Unable to load notifications. Please try again.");
    } finally {
      this.busy.set(false);
    }
  }
  changePage(offset: number) {
    this.page += offset;
    void this.refresh();
  }
  async markRead(id: string) {
    this.busy.set(true);
    try {
      await this.service.markRead(id);
      await this.refresh();
    } catch {
      this.error.set("Unable to mark notification as read. Please try again.");
    } finally {
      this.busy.set(false);
    }
  }
}
