import { AuditActionComponent } from "../../shared/audit-action.component";
import { ModalRef, ModalModule, ModalService } from "../../shared/modal/modal";
import {
  Component,
  OnInit,
  TemplateRef,
  ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { RouterModule } from "@angular/router";
import { IFile } from "../file";
import { FileService } from "../file.service";
import { IAuditLogEntry } from "../../auditlogs/audit-log";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  selector: "app-list-files",
  templateUrl: "./list-files.component.html",
  styleUrls: ["./list-files.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AuditActionComponent,
    CommonModule,
    RouterModule,
    ModalModule,
    ActionIconComponent,
  ],
})
export class ListFilesComponent implements OnInit {
  files: IFile[] = [];
  selectedFile: IFile = null;
  modalRef: ModalRef<unknown>;
  errorMessage;
  auditLogs: IAuditLogEntry[];
  constructor(
    private fileService: FileService,
    private dialog: ModalService,
  ) {}

  ngOnInit(): void {
    this.fileService.getFiles().subscribe({
      next: (files) => {
        this.files = files;
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  download(file: IFile) {
    this.fileService.downloadFile(file).subscribe({
      next: (rs) => {
        const url = window.URL.createObjectURL(rs);
        const element = document.createElement("a");
        element.href = url;
        element.download = file.fileName;
        document.body.appendChild(element);
        element.click();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  deleteFile(template: TemplateRef<unknown>, file: IFile) {
    this.selectedFile = file;
    this.modalRef = this.dialog.open(template, { width: "400px" });
  }

  confirmDelete() {
    this.fileService.deleteFile(this.selectedFile).subscribe({
      next: (rs) => {
        console.log(rs);
        this.modalRef.close();
        this.ngOnInit();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  cancelDelete() {
    this.modalRef.close();
  }

  viewAuditLogs(template: TemplateRef<unknown>, file: IFile) {
    this.fileService.getAuditLogs(file.id).subscribe({
      next: (logs) => {
        this.auditLogs = logs;
        this.dialog.open(template, { width: "90%", maxWidth: "1200px" });
      },
      error: (err) => (this.errorMessage = err),
    });
  }
}
