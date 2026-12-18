import { Component } from "@angular/core";
import { RouterModule } from "@angular/router";
import { ActionIconComponent } from "../shared/action-icon.component";

@Component({
  selector: "app-playgrounds",
  standalone: true,
  imports: [RouterModule, ActionIconComponent],
  templateUrl: "./playgrounds.component.html",
})
export class PlaygroundsComponent {}
