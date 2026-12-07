import { Component, OnDestroy, OnInit, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { ActionIconComponent } from "../shared/action-icon.component";
import { NotificationsService } from "./notifications.service";

@Component({
  selector: "app-notification-bell",
  standalone: true,
  imports: [RouterLink, ActionIconComponent],
  template: `<a routerLink="/notifications" class="btn btn-outline-secondary position-relative" aria-label="Notifications" [title]="service.unreadCount() + ' unread notifications'">
    <app-action-icon action="notification" />
    @if (service.unreadCount() > 0) {
      <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" [attr.aria-label]="service.unreadCount() + ' unread notifications'">{{service.unreadCount() > 99 ? '99+' : service.unreadCount()}}</span>
    }
  </a>`,
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  readonly service = inject(NotificationsService);
  private timer?: ReturnType<typeof setInterval>;
  private readonly refresh = () => void this.service.refreshCount();
  ngOnInit() {
    this.refresh();
    this.timer = setInterval(this.refresh, 30000);
    window.addEventListener("focus", this.refresh);
    window.addEventListener("notifications-changed", this.refresh);
  }
  ngOnDestroy() {
    clearInterval(this.timer);
    window.removeEventListener("focus", this.refresh);
    window.removeEventListener("notifications-changed", this.refresh);
  }
}
