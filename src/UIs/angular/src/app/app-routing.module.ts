import { OpenNotificationComponent } from "./notifications/open-notification.component";
import { NotificationsComponent } from "./notifications/notifications.component";
import { AdminComponent } from "./admin/admin.component";
import { Routes } from "@angular/router";
import { WelcomeComponent } from "./core/welcome.component";
import { OidcLoginRedirect } from "./auth/oidc-login-redirect.component";

// Products
import { ListProductsComponent } from "./products/list-products/list-products.component";
import { ProductDetailComponent } from "./products/view-product-details/product-detail.component";
import { AddProductComponent } from "./products/add-product/add-product.component";
import { EditProductComponent } from "./products/edit-product/edit-product.component";
import { ProductDetailGuard } from "./products/view-product-details/product-detail.guard";
import { AddProductGuard } from "./products/add-product/add-product.guard";
import { EditProductGuard } from "./products/edit-product/edit-product.guard";

// Users
import { ListUsersComponent } from "./users/list-users/list-users.component";
import { AddEditUserComponent } from "./users/add-edit-user/add-edit-user.component";
import { ViewUserDetailsComponent } from "./users/view-user-details/view-user-details.component";
import { RolesComponent } from "./roles/roles.component";

// Files
import { ListFilesComponent } from "./files/list-files/list-files.component";
import { UploadFileComponent } from "./files/upload-file/upload-file.component";
import { EditFileComponent } from "./files/edit-file/edit-file.component";

// Settings
import { ConfigurationEntryListComponent } from "./configurationgroups/configuration-entry-list.component";

// Audit Logs
import { AuditLogListComponent } from "./auditlogs/audit-log-list.component";

export const routes: Routes = [
  { path: "notifications/open/:deliveryId", component: OpenNotificationComponent },
  { path: "notifications", component: NotificationsComponent },
  { path: "admin", redirectTo: "admin/playgrounds/notification/web-push", pathMatch: "full" },
  { path: "admin/playgrounds", redirectTo: "admin/playgrounds/notification/web-push", pathMatch: "full" },
  { path: "admin/playgrounds/notification", redirectTo: "admin/playgrounds/notification/web-push", pathMatch: "full" },
  { path: "admin/playgrounds/notification/email", component: AdminComponent, data: { view: "email" } },
  { path: "admin/playgrounds/notification/sms", component: AdminComponent, data: { view: "sms" } },
  { path: "admin/playgrounds/notification/mobile-push", component: AdminComponent, data: { view: "mobilepush" } },
  { path: "admin/playgrounds/notification/in-app", component: AdminComponent, data: { view: "inapp" } },
  { path: "admin/playgrounds/notification/web-push", component: AdminComponent, data: { view: "webpush" } },
  { path: "welcome", component: WelcomeComponent },
  { path: "oidc-login-redirect", component: OidcLoginRedirect },

  // Products routes
  { path: "products", component: ListProductsComponent },
  {
    path: "products/add",
    component: AddProductComponent,
    canDeactivate: [AddProductGuard],
  },
  {
    path: "products/edit/:id",
    component: EditProductComponent,
    canDeactivate: [EditProductGuard],
  },
  {
    path: "products/:id",
    component: ProductDetailComponent,
    canActivate: [ProductDetailGuard],
  },

  // Users routes
  { path: "users", component: ListUsersComponent },
  {
    path: "users/add",
    component: AddEditUserComponent,
  },
  {
    path: "users/edit/:id",
    component: AddEditUserComponent,
  },
  {
    path: "users/:id",
    component: ViewUserDetailsComponent,
  },
  { path: "roles", component: RolesComponent },
  { path: "roles/:id", component: RolesComponent },

  // Files routes
  { path: "files", component: ListFilesComponent },
  {
    path: "files/upload",
    component: UploadFileComponent,
  },
  {
    path: "files/edit/:id",
    component: EditFileComponent,
  },

  // Settings route
  { path: "configurationgroups", component: ConfigurationEntryListComponent },

  // Audit logs route
  { path: "auditlogs", component: AuditLogListComponent },

  { path: "", redirectTo: "welcome", pathMatch: "full" },
  { path: "**", redirectTo: "welcome", pathMatch: "full" },
];
