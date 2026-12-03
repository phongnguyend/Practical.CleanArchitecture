import { MembershipComponent } from "../../roles/membership.component";
import { ModalRef, ModalModule, ModalService } from "../../shared/modal/modal";
import {
  Component,
  OnInit,
  TemplateRef,
  ChangeDetectionStrategy,
} from "@angular/core";

import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { IUser } from "../user";
import { UserService } from "../user.service";
import { Router, ActivatedRoute } from "@angular/router";
import { NgForm } from "@angular/forms";
import { NgIcon } from "@ng-icons/core";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  selector: "app-view-user-details",
  templateUrl: "./view-user-details.component.html",
  styleUrls: ["./view-user-details.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    MembershipComponent,
    FormsModule,
    RouterModule,
    ModalModule,
    NgIcon,
    ActionIconComponent,
  ],
})
export class ViewUserDetailsComponent implements OnInit {
  user: IUser = null;
  setPasswordModel: { password?: string; confirmPassword?: string } = {};
  passwordValidationErrors: { code: string; description: string }[] = [];
  postErrorMessage: string = "";
  setPasswordModalRef: ModalRef<unknown>;
  sendPasswordResetEmailModalRef: ModalRef<unknown>;
  sendEmailAddressConfirmationEmailModalRef: ModalRef<unknown>;
  constructor(
    private userService: UserService,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: ModalService,
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get("id");
    if (id) {
      this.userService.getUser(id).subscribe({
        next: (user) => {
          this.user = user;
        },
        error: (err) => (this.postErrorMessage = err),
      });
    }
  }

  setPasswordModal(template: TemplateRef<unknown>) {
    this.setPasswordModel = {};
    this.passwordValidationErrors = [];
    this.setPasswordModalRef = this.dialog.open(template, {
      width: "600px",
    });
  }

  sendPasswordResetEmailModal(template: TemplateRef<unknown>) {
    this.sendPasswordResetEmailModalRef = this.dialog.open(template, {
      width: "400px",
    });
  }

  confirmSendPasswordResetEmail() {
    this.userService.sendPasswordResetEmail(this.user.id).subscribe({
      next: () => {
        this.sendPasswordResetEmailModalRef.close();
      },
      error: (err) => {
        this.postErrorMessage = err;
      },
    });
  }

  sendEmailAddressConfirmationEmailModal(template: TemplateRef<unknown>) {
    this.sendEmailAddressConfirmationEmailModalRef = this.dialog.open(
      template,
      {
        width: "400px",
      },
    );
  }

  confirmSendEmailAddressConfirmationEmail() {
    this.userService.sendEmailAddressConfirmationEmail(this.user.id).subscribe({
      next: () => {
        this.sendEmailAddressConfirmationEmailModalRef.close();
      },
      error: (err) => {
        this.postErrorMessage = err;
      },
    });
  }

  confirmSetPassword(form: NgForm) {
    if (form.invalid) {
      return;
    }
    if (
      this.setPasswordModel.password &&
      this.setPasswordModel.password == this.setPasswordModel.confirmPassword
    ) {
      this.userService
        .setPassword(this.user.id, this.setPasswordModel.confirmPassword)
        .subscribe({
          next: () => {
            setTimeout(() => {
              this.setPasswordModel = {};
            }, 1000);
            this.setPasswordModalRef.close();
          },
          error: (err) => {
            if (Array.isArray(err)) {
              this.passwordValidationErrors = err;
            } else {
              this.postErrorMessage = err;
            }
          },
        });
    }
  }
}
