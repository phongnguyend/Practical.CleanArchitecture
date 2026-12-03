import { ModalRef, ModalModule, ModalService } from "../shared/modal/modal";
import {
  Component,
  OnInit,
  TemplateRef,
  ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { ConfigurationEntriesService } from "./configuration-entry.service";
import { IConfigurationEntry } from "./configuration-entry";
import { NgForm } from "@angular/forms";
import { GuidEmpty } from "../shared/constants";
import { FilePickerComponent } from "../shared/file-picker.component";
import { ActionIconComponent } from "../shared/action-icon.component";

@Component({
  selector: "app-configuration-entry-list",
  templateUrl: "./configuration-entry-list.component.html",
  styleUrls: ["./configuration-entry-list.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    ModalModule,
    ActionIconComponent,
    FilePickerComponent,
  ],
})
export class ConfigurationEntryListComponent implements OnInit {
  groups: { id: string; name: string }[] = [];
  groupId = "";
  groupName = "";
  groupSearch = "";
  get visibleGroups() {
    return this.groups.filter((group) =>
      group.name.toLowerCase().includes(this.groupSearch.toLowerCase()),
    );
  }
  editingGroupId = "";
  groupDialog: ModalRef<unknown>;
  groupError = "";
  groupBusy = false;
  get visibleEntries() {
    return this.configurationEntries.filter(
      (entry) => entry.groupId === this.groupId,
    );
  }
  get selectedGroup() {
    return this.groups.find((group) => group.id === this.groupId);
  }
  loadGroups(selected = this.groupId) {
    this.configurationEntriesService.getGroups().subscribe({
      next: (groups) => {
        this.groups = groups;
        this.groupId = groups.some((group) => group.id === selected)
          ? selected
          : "";
      },
      error: () => (this.groupError = "Could not load configuration groups."),
    });
  }
  openGroup(
    template: TemplateRef<unknown>,
    rename: boolean,
    target = this.groupId,
  ) {
    this.editingGroupId = rename ? target : "";
    this.groupName = rename
      ? (this.groups.find((group) => group.id === target)?.name ?? "")
      : "";
    this.groupError = "";
    this.groupDialog = this.dialog.open(template, { width: "500px" });
  }
  saveGroup(form: NgForm) {
    if (form.invalid || !this.groupName.trim()) {
      return;
    }
    this.groupBusy = true;
    this.configurationEntriesService
      .saveGroup(this.editingGroupId, this.groupName.trim())
      .subscribe({
        next: () => {
          this.groupBusy = false;
          this.loadGroups();
          this.groupDialog.close();
        },
        error: (error) => {
          this.groupBusy = false;
          this.groupError = error.error?.message ?? "Could not save group.";
        },
      });
  }
  deleteGroup() {
    this.groupBusy = true;
    this.configurationEntriesService
      .deleteGroup(this.editingGroupId)
      .subscribe({
        next: () => {
          this.groupBusy = false;
          this.loadGroups("");
          this.groupDialog.close();
        },
        error: (error) => {
          this.groupBusy = false;
          this.groupError = error.error?.message ?? "Could not delete group.";
        },
      });
  }

  GuidEmpty = GuidEmpty;
  configurationEntries: IConfigurationEntry[] = [];
  selectedEntry: IConfigurationEntry = null;
  addUpdateModalRef: ModalRef<unknown>;
  deleteModalRef: ModalRef<unknown>;
  importExcelModalRef: ModalRef<unknown>;
  errorMessage;
  importingFile;
  constructor(
    private configurationEntriesService: ConfigurationEntriesService,
    private dialog: ModalService,
  ) {}

  ngOnInit(): void {
    this.loadGroups();
    this.loadEntries();
  }

  selectGroup(id: string): void {
    this.groupId = id;
    this.loadEntries();
  }

  loadEntries(): void {
    if (!this.groupId) {
      this.configurationEntries = [];
      return;
    }
    this.configurationEntriesService
      .getConfigurationEntries(this.groupId)
      .subscribe({
        next: (configurationEntries) => {
          this.configurationEntries = configurationEntries;
        },
        error: (err) => (this.errorMessage = err),
      });
  }

  addEntry(template: TemplateRef<unknown>) {
    this.selectedEntry = {
      id: GuidEmpty,
      groupId: this.groupId,
      key: "",
      value: "",
      description: "",
      isSensitive: false,
      createdDateTime: new Date(),
    };
    this.addUpdateModalRef = this.dialog.open(template, {
      width: "700px",
    });
  }

  updateEntry(template: TemplateRef<unknown>, entry: IConfigurationEntry) {
    this.selectedEntry = {
      id: entry.id,
      groupId: entry.groupId,
      key: entry.key,
      value: entry.isSensitive ? "" : entry.value,
      description: entry.description,
      isSensitive: entry.isSensitive,
      createdDateTime: new Date(),
    };
    this.addUpdateModalRef = this.dialog.open(template, {
      width: "700px",
    });
  }

  deleteEntry(template: TemplateRef<unknown>, entry: IConfigurationEntry) {
    this.selectedEntry = entry;
    this.deleteModalRef = this.dialog.open(template, {
      width: "400px",
    });
  }

  confirmAddUpdate(form: NgForm) {
    if (form.invalid) {
      return;
    }
    const request =
      this.selectedEntry.id == GuidEmpty
        ? this.configurationEntriesService.addConfigurationEntry(
            this.selectedEntry,
          )
        : this.configurationEntriesService.updateConfigurationEntry(
            this.selectedEntry,
          );

    request.subscribe({
      next: (rs) => {
        console.log(rs);
        this.addUpdateModalRef.close();
        this.ngOnInit();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  confirmDelete() {
    this.configurationEntriesService
      .deleteConfigurationEntry(this.selectedEntry)
      .subscribe({
        next: (rs) => {
          console.log(rs);
          this.deleteModalRef.close();
          this.ngOnInit();
        },
        error: (err) => (this.errorMessage = err),
      });
  }

  cancelDelete() {
    this.deleteModalRef.close();
  }

  exportAsExcel() {
    this.configurationEntriesService.exportAsExcel(this.groupId).subscribe({
      next: (rs) => {
        const url = window.URL.createObjectURL(rs);
        const element = document.createElement("a");
        element.href = url;
        element.download = "Settings.xlsx";
        document.body.appendChild(element);
        element.click();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  openImportExcelModal(template: TemplateRef<unknown>) {
    this.importingFile = null;
    this.importExcelModalRef = this.dialog.open(template, {
      width: "500px",
    });
  }

  handleFileInput(files: FileList | null) {
    this.importingFile = files?.item(0) ?? null;
  }

  confirmImportExcelFile(form: NgForm) {
    if (form.invalid || !this.importingFile) {
      return;
    }

    const request = this.configurationEntriesService.importExcelFile(
      this.importingFile,
      this.groupId,
    );

    request.subscribe({
      next: (rs) => {
        console.log(rs);
        this.importExcelModalRef.close();
        this.ngOnInit();
      },
      error: (err) => (this.errorMessage = err),
    });
  }
}
