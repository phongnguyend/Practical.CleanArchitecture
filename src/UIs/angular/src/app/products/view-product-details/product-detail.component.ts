import { AuditActionComponent } from "../../shared/audit-action.component";
import { ModalModule, ModalService } from "../../shared/modal/modal";
import {
  Component,
  OnInit,
  TemplateRef,
  ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { RouterModule } from "@angular/router";
import { ActivatedRoute, Router } from "@angular/router";

import { IProduct } from "../product";
import { ProductService } from "../product.service";
import { IAuditLogEntry } from "../../auditlogs/audit-log";
import { StarComponent } from "../../shared/star.component";
import { NgIcon } from "@ng-icons/core";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  templateUrl: "./product-detail.component.html",
  styleUrls: ["./product-detail.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AuditActionComponent,
    CommonModule,
    RouterModule,
    StarComponent,
    ModalModule,
    NgIcon,
    ActionIconComponent,
  ],
})
export class ProductDetailComponent implements OnInit {
  pageTitle = "Product Detail";
  errorMessage = "";
  product: IProduct | undefined;
  auditLogs: IAuditLogEntry[];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private dialog: ModalService,
  ) {}

  ngOnInit() {
    const param = this.route.snapshot.paramMap.get("id");
    if (param) {
      const id = param;
      this.getProduct(id);
    }
  }

  getProduct(id: string) {
    this.productService.getProduct(id).subscribe({
      next: (product) => (this.product = product),
      error: (err) => (this.errorMessage = err),
    });
  }

  onBack(): void {
    this.router.navigate(["/products"]);
  }

  viewAuditLogs(template: TemplateRef<unknown>) {
    const id = this.route.snapshot.paramMap.get("id");
    this.productService.getAuditLogs(id).subscribe({
      next: (logs) => {
        this.auditLogs = logs;
        this.dialog.open(template, { width: "90%", maxWidth: "1200px" });
      },
      error: (err) => (this.errorMessage = err),
    });
  }
}
