import OpenNotification from "./containers/Notifications/OpenNotification";
import Notifications from "./containers/Notifications/Notifications";
import Admin from "./containers/Admin/Admin";
import { Routes, Route, Navigate } from "react-router-dom";

import "./App.css";
import "./workspace.css";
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
      <Nav />
      <main id="main-content" tabIndex={-1}>
      <Routes>
        <Route path="/notifications/open/:deliveryId" element={<OpenNotification />} />
        <Route path="/notifications" element={<Notifications />} />
            <Route path="/admin" element={<Navigate to="/admin/playgrounds/notification/web-push" replace />} />
            <Route path="/admin/playgrounds" element={<Navigate to="/admin/playgrounds/notification/web-push" replace />} />
            <Route path="/admin/playgrounds/notification" element={<Navigate to="/admin/playgrounds/notification/web-push" replace />} />
            <Route path="/admin/playgrounds/notification/mobile-push" element={<Admin view="mobilepush" />} />
            <Route path="/admin/playgrounds/notification/in-app" element={<Admin view="inapp" />} />
            <Route path="/admin/playgrounds/notification/web-push" element={<Admin view="webpush" />} />
            <Route path="/admin/playgrounds/notification/email" element={<Admin view="email" />} />
            <Route path="/admin/playgrounds/notification/sms" element={<Admin view="sms" />} />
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
      </Routes>
      </main>
      <Notification />
    </div>
  );
}

export default App;
