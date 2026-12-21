import { AuthService } from "../auth/auth.service";
import { Component, DestroyRef, inject, signal } from "@angular/core";
import { NotificationsService, timeAgo, timestamp } from "../notifications/notifications.service";

@Component({
  selector: "app-diagnostics",
  standalone: true,
  templateUrl: "./diagnostics.component.html",
})
export class DiagnosticsComponent {
  readonly auth = inject(AuthService);
  readonly now = signal(Date.now());
  readonly timeAgo = timeAgo;
  readonly timestamp = timestamp;

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  readonly service = inject(NotificationsService);
}
