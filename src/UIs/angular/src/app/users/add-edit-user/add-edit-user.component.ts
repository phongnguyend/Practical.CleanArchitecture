import { HttpErrorResponse } from "@angular/common/http";
import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";

import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatTimepickerModule } from "@angular/material/timepicker";
import { MatNativeDateModule } from "@angular/material/core";
import { MatInputModule } from "@angular/material/input";
import { MatFormFieldModule } from "@angular/material/form-field";
import { IUser } from "../user";
import { UserService } from "../user.service";
import { Router, ActivatedRoute } from "@angular/router";
import { NgModel, NgForm } from "@angular/forms";
import { GuidEmpty } from "../../shared/constants";
import { NgIcon } from "@ng-icons/core";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  selector: "app-add-edit-user",
  templateUrl: "./add-edit-user.component.html",
  styleUrls: ["./add-edit-user.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    MatDatepickerModule,
    MatTimepickerModule,
    MatNativeDateModule,
    MatInputModule,
    MatFormFieldModule,
    NgIcon,
    ActionIconComponent,
  ],
})
export class AddEditUserComponent implements OnInit {
  formMode: string = "add";
  user: IUser = {
    id: GuidEmpty,
    userName: null,
    email: null,
    emailConfirmed: false,
    phoneNumber: null,
    phoneNumberConfirmed: false,
    twoFactorEnabled: false,
    lockoutEnabled: false,
    lockoutEnd: null,
    accessFailedCount: 0,
  };
  postErrorMessage: string = "";
  postError = false;
  isDirty = false;

  constructor(
    private userService: UserService,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get("id");
    if (id) {
      this.formMode = "edit";
      this.userService.getUser(id).subscribe({
        next: (user) => {
          this.user = user;
        },
        error: (err) => (this.postErrorMessage = err),
      });
    }
  }

  onBlur(field: NgModel) {
    if (field.dirty) {
      this.isDirty = true;
    }
    console.log("in onBlur: ", field.valid);
  }

  onSubmit(form: NgForm) {
    console.log("in onSubmit: ", form.value, this.user);

    if (form.valid) {
      const id = this.route.snapshot.paramMap.get("id");
      if (id) {
        this.userService.updateUser(this.user).subscribe(
          (result) => {
            console.log("success: ", result);
            this.isDirty = false;
            this.router.navigate(["/users", id]);
          },
          (error) => this.onHttpError(error),
        );
      } else {
        this.userService.addUser(this.user).subscribe(
          (result) => {
            console.log("success: ", result);
            this.isDirty = false;
            this.router.navigate(["/users", result.id]);
          },
          (error) => this.onHttpError(error),
        );
      }
    } else {
      this.postError = true;
      this.postErrorMessage = "Please fix the errors";
    }
  }

  onHttpError(errorResponse: HttpErrorResponse) {
    console.log("error: ", errorResponse);
    this.postError = true;
    this.postErrorMessage = errorResponse.error.errorMessage;
  }
}
