import { HttpErrorResponse } from "@angular/common/http";
import { Component, ChangeDetectionStrategy } from "@angular/core";

import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { RouterModule, Router } from "@angular/router";
import { IProduct } from "../product";
import { NgModel, NgForm } from "@angular/forms";
import { ProductService } from "../product.service";
import { GuidEmpty } from "../../shared/constants";
import { NgIcon } from "@ng-icons/core";
import { ActionIconComponent } from "../../shared/action-icon.component";

@Component({
  templateUrl: "./add-product.component.html",
  styleUrls: ["./add-product.component.css"],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    NgIcon,
    ActionIconComponent,
  ],
})
export class AddProductComponent {
  product: IProduct = {
    id: GuidEmpty,
    name: null,
    code: null,
    description: null,
    imageUrl: null,
    price: null,
    releaseDate: null,
    starRating: null,
  };
  postErrorMessage: string = "";
  postError = false;
  isDirty = false;

  constructor(
    private productService: ProductService,
    private router: Router,
  ) {}

  onBlur(field: NgModel) {
    if (field.dirty) {
      this.isDirty = true;
    }
    console.log("in onBlur: ", field.valid);
  }

  onSubmit(form: NgForm) {
    console.log("in onSubmit: ", form.value, this.product);

    if (form.valid) {
      this.productService.addProduct(this.product).subscribe(
        (result) => {
          console.log("success: ", result);
          this.isDirty = false;
          this.router.navigate(["/products", result.id]);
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
