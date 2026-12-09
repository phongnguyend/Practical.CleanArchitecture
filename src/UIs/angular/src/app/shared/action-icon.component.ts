import { ChangeDetectionStrategy, Component, Input } from "@angular/core";
import { NgIcon } from "@ng-icons/core";

export type ActionIconName = keyof typeof iconNames;

const iconNames = {
  notification: "lucideBell",
  refresh: "lucideRotateCw",
  add: "lucidePlus",
  audit: "lucideClipboardList",
  back: "lucideChevronLeft",
  cancel: "lucideX",
  close: "lucideX",
  confirm: "lucideCheck",
  delete: "lucideTrash2",
  download: "lucideDownload",
  edit: "lucidePencil",
  export: "lucideFileDown",
  external: "lucideExternalLink",
  files: "lucideFiles",
  first: "lucideChevronsLeft",
  history: "lucideHistory",
  home: "lucideHouse",
  import: "lucideFileUp",
  key: "lucideKeyRound",
  last: "lucideChevronsRight",
  login: "lucideLogIn",
  logout: "lucideLogOut",
  mail: "lucideMail",
  next: "lucideChevronRight",
  previous: "lucideChevronLeft",
  products: "lucidePackage",
  roles: "lucideShield",
  save: "lucideSave",
  settings: "lucideSettings",
  show: "lucideEye",
  hide: "lucideEyeOff",
  upload: "lucideUpload",
  users: "lucideUsers",
  view: "lucideEye",
} as const;

@Component({
  selector: "app-action-icon",
  standalone: true,
  imports: [NgIcon],
  template: `<ng-icon [name]="iconName" size="16" [class.me-1]="!iconOnly" aria-hidden="true" />`,
  styles: [":host { display: inline-flex; align-items: center; vertical-align: middle; }"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionIconComponent {
  @Input({ required: true }) action: ActionIconName;
  @Input() iconOnly = false;

  get iconName(): (typeof iconNames)[ActionIconName] {
    return iconNames[this.action];
  }
}
