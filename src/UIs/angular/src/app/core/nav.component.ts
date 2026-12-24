import { NotificationBellComponent } from "../notifications/notification-bell.component";
import { Component, ChangeDetectionStrategy } from "@angular/core";

import { RouterModule } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { PermissionKeys } from "../auth/permissionKeys";
import { ActionIconComponent } from "../shared/action-icon.component";
import { ThemeSwitcherComponent } from "../shared/theme-switcher.component";

@Component({
  selector: "app-nav",
  templateUrl: "./nav.component.html",
  styleUrls: ["./nav.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [NotificationBellComponent, RouterModule, ActionIconComponent, ThemeSwitcherComponent],
})
export class NavComponent {
  protected readonly permissionKeys = PermissionKeys;
  pageTitle = "ClassifiedAds.Angular";

  constructor(public auth: AuthService) {}

  login() {
    this.auth.login("");
  }

  logout() {
    this.auth.logout();
  }
}
