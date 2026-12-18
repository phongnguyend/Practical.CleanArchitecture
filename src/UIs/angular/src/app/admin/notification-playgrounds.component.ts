import { Component, inject } from "@angular/core";
import { ActivatedRoute, RouterModule } from "@angular/router";
import { ActionIconComponent } from "../shared/action-icon.component";
import { NotificationPlaygroundComponent } from "./notification-playground.component";

@Component({
  selector: "app-notification-playgrounds",
  standalone: true,
  imports: [RouterModule, ActionIconComponent, NotificationPlaygroundComponent],
  templateUrl: "./notification-playgrounds.component.html",
})
export class NotificationPlaygroundsComponent {
  readonly channel: string = inject(ActivatedRoute).snapshot.data["channel"];
  readonly channels = [
    { path: "web-push", label: "Web Push" },
    { path: "mobile-push", label: "Mobile Push" },
    { path: "in-app", label: "In-App" },
    { path: "email", label: "Email" },
    { path: "sms", label: "SMS" },
  ];
}
