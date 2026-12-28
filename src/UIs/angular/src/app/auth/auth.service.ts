import { deviceRegistration } from "./deviceRegistration";
import type { PermissionKey } from "./permissionKeys";
import { tokenTimes } from "./tokenTimes";
import { Injectable, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { UserManager, User, WebStorageStateStore } from "oidc-client-ts";

import { IUser } from "./user.model";
import { environment } from "../../environments/environment";

@Injectable({
  providedIn: "root",
})
export class AuthService {
  private _userManager: UserManager;
  private _user: User;
  private readonly permissions = signal(new Set<string>());
  readonly permissionsLoaded = signal(false);
  readonly permissionError = signal(false);

  can(key: PermissionKey) {
    return this.permissions().has(key);
  }

  private setUser(user: User) {
    this._user = user;
    this.permissions.set(new Set<string>());
    this.permissionError.set(false);
    this.permissionsLoaded.set(false);
    const device = deviceRegistration("Angular");
    if (device) {
      this.httpClient.post(environment.ResourceServer.Endpoint + "me/devices", device).subscribe({
        error: () => console.warn("Device registration unavailable."),
      });
    }
    this.httpClient.get<{ key: string }[]>(environment.ResourceServer.Endpoint + "me/permissions").subscribe({
      next: grants => {
        if (this._user === user) {
          this.permissions.set(new Set(grants.map(grant => grant.key)));
          this.permissionsLoaded.set(true);
        }
      },
      error: () => {
        if (this._user === user) {
          this.permissionError.set(true);
          this.permissionsLoaded.set(true);
        }
      },
    });
  }

  constructor(private httpClient: HttpClient) {
    const config = {
      authority: environment.OpenIdConnect.Authority,
      client_id: environment.OpenIdConnect.ClientId,
      redirect_uri: `${environment.CurrentUrl}oidc-login-redirect`,
      scope: "openid profile ClassifiedAds.WebAPI",
      response_type: "code",
      post_logout_redirect_uri: `${environment.CurrentUrl}?postLogout=true`,
      userStore: new WebStorageStateStore({ store: window.localStorage }),
    };
    this._userManager = new UserManager(config);
    this._userManager.events.addUserLoaded((user) => {
      this.setUser(user);
    });
  }

  getTokenTimes() {
    return tokenTimes(this._user?.access_token, this._user?.refresh_token, this._user?.expires_at ? this._user.expires_at * 1000 : undefined);
  }

  loadUser() {
    const promise = this._userManager.getUser();
    promise.then((user) => {
      if (user && !user.expired) {
        this.setUser(user);
      }
    });
    return promise;
  }

  login(returnUrl: string, reauthenticate = false): Promise<void> {
    console.log("Return Url:", returnUrl);
    localStorage.setItem("returnUrl", returnUrl);
    return this._userManager.signinRedirect(reauthenticate ? { prompt: "login" } : {});
  }

  async logout(): Promise<void> {
    await (await import("../../web-push")).stopBrowserPush();
    return this._userManager.signoutRedirect();
  }

  isLoggedIn(): boolean {
    return !!(this._user && this._user.access_token && !this._user.expired);
  }

  getAccessToken(): string {
    return this._user ? this._user.access_token : "";
  }

  signoutRedirectCallback(): ReturnType<
    UserManager["signoutRedirectCallback"]
  > {
    return this._userManager.signoutRedirectCallback();
  }

  getCurrentUser(): IUser {
    return {
      id: this._user.profile.sub,
      userName: "phongnguyend",
      firstName: "Phong",
      lastName: "Nguyen",
    };
  }

  isAuthenticated() {
    return this.isLoggedIn();
  }

  updateCurrentUser(firstName: string, lastName: string) {
    if (this._user) {
      this._user.profile.given_name = firstName;
      this._user.profile.family_name = lastName;
    }
  }
}
