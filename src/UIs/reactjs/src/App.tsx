import OpenNotification from "./containers/Notifications/OpenNotification";
import Notifications from "./containers/Notifications/Notifications";
import Admin from "./containers/Admin/Admin";
import Diagnostics from "./containers/Admin/Diagnostics";
import Playgrounds from "./containers/Admin/Playgrounds";
import MediaPlayground from "./containers/Admin/MediaPlayground";
import LocationPlayground from "./containers/Admin/LocationPlayground";
import NotificationPlaygrounds from "./containers/Admin/NotificationPlaygrounds";
import { Routes, Route, Navigate } from "react-router-dom";

import "./App.css";
import "./workspace.css";
import { isAuthenticated } from "./containers/Auth/authService";
import { PermissionProvider, SectionGuard } from "./permissions";
import Nav from "./components/Nav/Nav";
import Notification from "./components/Notification/Notification";
import Home from "./containers/Home/Home";
import OidcLoginRedirect from "./containers/Auth/OidcLoginRedirect";
import ListConfigurationEntries from "./containers/ConfigurationGroups/ListConfigurationEntries/ListConfigurationEntries";
import ListProducts from "./containers/Products/ListProducts/ListProducts";
import AddProduct from "./containers/Products/AddProduct/AddProduct";
import ViewProduct from "./containers/Products/ViewProduct/ViewProduct";
import AuditLogs from "./containers/AuditLogs/AuditLogs";
import ListFiles from "./containers/Files/ListFiles/ListFiles";
import UploadFile from "./containers/Files/UploadFile/UploadFile";
import EditFile from "./containers/Files/EditFile/EditFile";
import ListUsers from "./containers/Users/ListUsers/ListUsers";
import AddUser from "./containers/Users/AddUser/AddUser";
import ViewUser from "./containers/Users/ViewUser/ViewUser";
import Roles from "./containers/Roles/Roles";
import Login from "./containers/Auth/Login";
import Logout from "./containers/Auth/Logout";

function App() {
  return (
    <div className="container ui-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <PermissionProvider signedIn={!!isAuthenticated()}>
      <Nav />
      <main id="main-content" tabIndex={-1}>
      <SectionGuard><Routes>
        <Route path="/notifications/open/:deliveryId" element={<OpenNotification />} />
        <Route path="/notifications" element={<Notifications />} />
            <Route path="/admin" element={<Admin />}>
              <Route index element={<Navigate to="playgrounds/notification/web-push" replace />} />
              <Route path="diagnostics" element={<Diagnostics />} />
              <Route path="playgrounds" element={<Playgrounds />}>
                <Route index element={<Navigate to="notification/web-push" replace />} />
                <Route path="media" element={<MediaPlayground />} />
                <Route path="location" element={<LocationPlayground />} />
                <Route path="notification">
                  <Route index element={<Navigate to="web-push" replace />} />
                  <Route path="web-push" element={<NotificationPlaygrounds channel="webpush" />} />
                  <Route path="mobile-push" element={<NotificationPlaygrounds channel="mobilepush" />} />
                  <Route path="in-app" element={<NotificationPlaygrounds channel="inapp" />} />
                  <Route path="email" element={<NotificationPlaygrounds channel="email" />} />
                  <Route path="sms" element={<NotificationPlaygrounds channel="sms" />} />
                </Route>
              </Route>
            </Route>
        <Route path="/home" element={<Home />} />
        <Route path="/oidc-login-redirect" element={<OidcLoginRedirect />} />
        <Route path="/configurationgroups" element={<ListConfigurationEntries />} />
        <Route path="/files/upload" element={<UploadFile />} />
        <Route path="/files/edit/:id" element={<EditFile />} />
        <Route path="/files" element={<ListFiles />} />
        <Route path="/products/add" element={<AddProduct />} />
        <Route path="/products/edit/:id" element={<AddProduct />} />
        <Route path="/products/:id" element={<ViewProduct />} />
        <Route path="/products" element={<ListProducts />} />
        <Route path="/users/add" element={<AddUser />} />
        <Route path="/users/edit/:id" element={<AddUser />} />
        <Route path="/users/:id" element={<ViewUser />} />
        <Route path="/users" element={<ListUsers />} />
        <Route path="/roles/:id" element={<Roles mode="view" />} />
        <Route path="/roles" element={<Roles mode="list" />} />
        <Route path="/auditlogs" element={<AuditLogs />} />
        <Route path="/login" element={<Login />} />
        <Route path="/logout" element={<Logout />} />
        <Route path="*" element={<Navigate to="/home" />} />
      </Routes></SectionGuard>
      </main>
      </PermissionProvider>
      <Notification />
    </div>
  );
}

export default App;
