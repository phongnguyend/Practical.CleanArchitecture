import { createRouter, createWebHistory } from "vue-router";
import Home from "../views/Home.vue";
import OidcLoginRedirect from "../auth/OidcLoginRedirect.vue";

const routes = [
  { path: "/notifications/open/:deliveryId", component: () => import("../views/OpenNotification.vue") },
  { path: "/notifications", component: () => import("../views/Notifications.vue") },
  {
    path: "/admin",
    component: () => import("../views/admin/Admin.vue"),
    redirect: "/admin/playgrounds/notification/web-push",
    children: [
      {
        path: "diagnostics",
        component: () => import("../views/admin/Diagnostics.vue"),
      },
      {
        path: "playgrounds",
        component: () => import("../views/admin/Playgrounds.vue"),
        redirect: "/admin/playgrounds/notification/web-push",
        children: [
          { path: "media", component: () => import("../views/admin/MediaPlayground.vue") },
          { path: "location", component: () => import("../views/admin/LocationPlayground.vue") },
          { path: "notification", redirect: "/admin/playgrounds/notification/web-push" },
          ...["web-push", "mobile-push", "in-app", "email", "sms"].map(path => ({
            path: "notification/" + path,
            component: () => import("../views/admin/NotificationPlaygrounds.vue"),
            props: { channel: path.replace("-", "") },
          })),
        ],
      },
    ],
  },
  {
    path: "/",
    name: "Home",
    component: Home,
  },
  {
    path: "/oidc-login-redirect",
    name: "OidcLoginRedirect",
    component: OidcLoginRedirect,
  },
  {
    path: "/configurationgroups",
    name: "Configuration Groups",
    component: () => import("../views/configurationgroups/List.vue"),
  },
  {
    path: "/files",
    name: "Files",
    component: () => import("../views/files/List.vue"),
  },
  {
    path: "/files/upload",
    name: "UploadFile",
    component: () => import("../views/files/Upload.vue"),
  },
  {
    path: "/files/edit/:id",
    name: "EditFile",
    component: () => import("../views/files/Edit.vue"),
  },
  {
    path: "/products",
    name: "Products",
    component: () => import("../views/products/List.vue"),
  },
  {
    path: "/products/add",
    name: "AddProduct",
    component: () => import("../views/products/Edit.vue"),
  },
  {
    path: "/products/edit/:id",
    name: "EditProduct",
    component: () => import("../views/products/Edit.vue"),
  },
  {
    path: "/products/:id",
    name: "ProductDetail",
    component: () => import("../views/products/Detail.vue"),
  },
  {
    path: "/users",
    name: "Users",
    component: () => import("../views/users/List.vue"),
  },
  {
    path: "/users/add",
    name: "AddUser",
    component: () => import("../views/users/Edit.vue"),
  },
  {
    path: "/users/edit/:id",
    name: "EditUser",
    component: () => import("../views/users/Edit.vue"),
  },
  {
    path: "/users/:id",
    name: "UserDetail",
    component: () => import("../views/users/Detail.vue"),
  },
  { path: "/roles", name: "Roles", component: () => import("../views/roles/Roles.vue") },
  { path: "/roles/:id", name: "RoleDetail", component: () => import("../views/roles/Roles.vue") },
  {
    path: "/auditlogs",
    name: "AuditLogs",
    component: () => import("../views/auditlogs/List.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

export default router;
