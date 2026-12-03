import { AuditActionComponent } from "../../shared/audit-action.component";
import { ModalRef, ModalModule, ModalService } from "../../shared/modal/modal";
import {
  Component,
  OnInit,
  TemplateRef,
  ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";

import { IProduct } from "../product";
import { ProductService } from "../product.service";
import { Title } from "@angular/platform-browser";
import { IAuditLogEntry } from "../../auditlogs/audit-log";
import { NgForm } from "@angular/forms";
import { StarComponent } from "../../shared/star.component";
import { DeleteProductComponent } from "../delete-product/delete-product.component";
import { FilePickerComponent } from "../../shared/file-picker.component";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  templateUrl: "./list-products.component.html",
  styleUrls: ["./list-products.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AuditActionComponent,
    CommonModule,
    FormsModule,
    RouterModule,
    StarComponent,
    DeleteProductComponent,
    ModalModule,
    ActionIconComponent,
    FilePickerComponent,
  ],
})
export class ListProductsComponent implements OnInit {
  pageTitle = "Product List";
  imageWidth = 50;
  imageMargin = 2;
  showImage = false;
  errorMessage = "";
  auditLogs: IAuditLogEntry[];

  _listFilter = "";
  get listFilter(): string {
    return this._listFilter;
  }
  set listFilter(value: string) {
    this._listFilter = value;
    this.filteredProducts = this.listFilter
      ? this.performFilter(this.listFilter)
      : this.products;
  }

  filteredProducts: IProduct[] = [];
  products: IProduct[] = [];

  importCsvModalRef: ModalRef<unknown>;
  importingFile;

  constructor(
    private productService: ProductService,
    private titleService: Title,
    private dialog: ModalService,
  ) {
    this.titleService.setTitle("ClassifiedAds Angular - Product");
  }

  onRatingClicked(message: string): void {
    this.pageTitle = "Product List: " + message;
  }

  onDeleteConfirmed(product: IProduct): void {
    this.productService.deleteProduct(product).subscribe({
      next: (rs) => {
        console.log(rs);
        this.ngOnInit();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  performFilter(filterBy: string): IProduct[] {
    filterBy = filterBy.toLocaleLowerCase();
    return this.products.filter(
      (product: IProduct) =>
        product.name.toLocaleLowerCase().indexOf(filterBy) !== -1,
    );
  }

  toggleImage(): void {
    this.showImage = !this.showImage;
  }

  ngOnInit(): void {
    this.productService.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.filteredProducts = this.products;
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  viewAuditLogs(template: TemplateRef<unknown>, id: string) {
    this.productService.getAuditLogs(id).subscribe({
      next: (logs) => {
        this.auditLogs = logs;
        this.dialog.open(template, { width: "90%", maxWidth: "1200px" });
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  exportAsPdf() {
    this.productService.exportAsPdf().subscribe({
      next: (rs) => {
        const url = window.URL.createObjectURL(rs);
        const element = document.createElement("a");
        element.href = url;
        element.download = "Products.pdf";
        document.body.appendChild(element);
        element.click();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  exportAsCsv() {
    this.productService.exportAsCsv().subscribe({
      next: (rs) => {
        const url = window.URL.createObjectURL(rs);
        const element = document.createElement("a");
        element.href = url;
        element.download = "Products.csv";
        document.body.appendChild(element);
        element.click();
      },
      error: (err) => (this.errorMessage = err),
    });
  }

  openImportCsvModal(template: TemplateRef<unknown>) {
    this.importingFile = null;
    this.importCsvModalRef = this.dialog.open(template, {
      width: "400px",
    });
  }

  handleFileInput(files: FileList | null) {
    this.importingFile = files?.item(0) ?? null;
  }

  confirmImportCsvFile(form: NgForm) {
    if (form.invalid || !this.importingFile) {
      return;
    }

    const request = this.productService.importCsvFile(this.importingFile);

    request.subscribe({
      next: (rs) => {
        console.log(rs);
        this.importCsvModalRef.close();
        this.ngOnInit();
      },
      error: (err) => (this.errorMessage = err),
    });
  }
}
