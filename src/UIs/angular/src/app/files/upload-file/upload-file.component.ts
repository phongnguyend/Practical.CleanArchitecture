import { HttpErrorResponse } from "@angular/common/http";
import { Component, ChangeDetectionStrategy } from "@angular/core";

import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { IFile } from "../file";
import { Router, ActivatedRoute } from "@angular/router";
import { FileService } from "../file.service";
import { NgModel, NgForm } from "@angular/forms";
import { GuidEmpty } from "../../shared/constants";
import { NgIcon } from "@ng-icons/core";
import { FilePickerComponent } from "../../shared/file-picker.component";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  selector: "app-upload-file",
  templateUrl: "./upload-file.component.html",
  styleUrls: ["./upload-file.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    FormsModule,
    RouterModule,
    NgIcon,
    ActionIconComponent,
    FilePickerComponent,
  ],
})
export class UploadFileComponent {
  file: IFile = {
    id: GuidEmpty,
    name: null,
    description: null,
    uploadedTime: null,
    fileName: null,
    size: 0,
    formFile: null,
    encrypted: false,
  };
  postErrorMessage: string = "";
  postError = false;
  isDirty = false;

  constructor(
    private fileService: FileService,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  onBlur(field: NgModel) {
    if (field.dirty) {
      this.isDirty = true;
    }
    console.log("in onBlur: ", field.valid);
  }

  handleFileInput(files: FileList | null) {
    this.file.formFile = files?.item(0) ?? null;
  }

  onSubmit(form: NgForm) {
    console.log("in onSubmit: ", form.value, this.file);
    if (form.valid && this.file.formFile) {
      this.fileService.uploadFile(this.file).subscribe(
        (result) => {
          console.log("success: ", result);
          this.isDirty = false;
          this.router.navigate(["/files/edit", result.id]);
        },
        (error) => this.onHttpError(error),
      );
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
