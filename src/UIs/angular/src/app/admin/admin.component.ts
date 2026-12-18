import { Component } from "@angular/core";
import { RouterModule } from "@angular/router";
import { ActionIconComponent } from "../shared/action-icon.component";

@Component({
  selector: "app-admin",
  standalone: true,
  imports: [RouterModule, ActionIconComponent],
  templateUrl: "./admin.component.html",
})
export class AdminComponent {}
