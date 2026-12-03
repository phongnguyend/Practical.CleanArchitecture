import { confirmModal } from "../../shared/modal/modalRuntime";
import { Injectable } from "@angular/core";
import { UrlTree } from "@angular/router";
import { Observable } from "rxjs";
import { AddProductComponent } from "./add-product.component";

@Injectable({
  providedIn: "root",
})
export class AddProductGuard {
  canActivate():
    | Observable<boolean | UrlTree>
    | Promise<boolean | UrlTree>
    | boolean
    | UrlTree {
    return true;
  }
  canDeactivate(
    component: AddProductComponent,
  ):
    | Observable<boolean | UrlTree>
    | Promise<boolean | UrlTree>
    | boolean
    | UrlTree {
    if (component.isDirty) {
      return confirmModal(
        "There is unsaved work. Are you sure you want to leave?",
      );
    }
    return true;
  }
}
