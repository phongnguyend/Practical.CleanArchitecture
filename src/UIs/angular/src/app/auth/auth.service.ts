import { tokenTimes } from "./tokenTimes";
import { Injectable } from "@angular/core";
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
      this._user = user;
    });
  }

  getTokenTimes() {
    return tokenTimes(this._user?.access_token, this._user?.refresh_token, this._user?.expires_at ? this._user.expires_at * 1000 : undefined);
  }

  loadUser() {
    const promise = this._userManager.getUser();
    promise.then((user) => {
      if (user && !user.expired) {
        this._user = user;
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
