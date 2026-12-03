import { confirmModal } from "../../shared/modal/modalRuntime";
import { Injectable } from "@angular/core";
import { UrlTree } from "@angular/router";
import { Observable } from "rxjs";
import { EditProductComponent } from "./edit-product.component";

@Injectable({
  providedIn: "root",
})
export class EditProductGuard {
  canActivate():
    | Observable<boolean | UrlTree>
    | Promise<boolean | UrlTree>
    | boolean
    | UrlTree {
    return true;
  }
  canDeactivate(
    component: EditProductComponent,
  ):
    | Observable<boolean | UrlTree>
    | Promise<boolean | UrlTree>
    | boolean
    | UrlTree {
    if (component.productForm.dirty) {
      return confirmModal(
        "There is unsaved work. Are you sure you want to leave?",
      );
    }
    return true;
  }
}
