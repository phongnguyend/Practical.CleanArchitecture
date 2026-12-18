import { Component, OnDestroy, OnInit, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ActionIconComponent } from "../shared/action-icon.component";
import { NotificationsService } from "./notifications.service";

const unreadCountIntervalMs = 30_000;

@Component({
  selector: "app-notification-bell",
  standalone: true,
  imports: [RouterLink, ActionIconComponent],
  template: `<a routerLink="/notifications" class="header-icon-button position-relative" aria-label="Notifications" [title]="service.unreadCount() + ' unread notifications'">
    <app-action-icon action="notification" [iconOnly]="true" />
    @if (service.unreadCount() > 0) {
      <span class="badge rounded-pill bg-danger" [attr.aria-label]="service.unreadCount() + ' unread notifications'">{{service.unreadCount() > 99 ? '99+' : service.unreadCount()}}</span>
    }
  </a>`,
  styles: [`.badge { position: absolute; top: 3px; inset-inline-end: 3px; font-size: 10px; line-height: 12px; padding: 0 4px; }`],
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  readonly service = inject(NotificationsService);
  private timer?: ReturnType<typeof setInterval>;
  private readonly refresh = () => this.service.refreshCount();
  ngOnInit() {
    this.refresh();
    this.timer = setInterval(() => this.service.refreshCount(true), unreadCountIntervalMs);
    window.addEventListener("focus", this.refresh);
    window.addEventListener("notifications-changed", this.refresh);
  }
  ngOnDestroy() {
    clearInterval(this.timer);
    this.service.cancelRefresh();
    window.removeEventListener("focus", this.refresh);
    window.removeEventListener("notifications-changed", this.refresh);
  }
}
