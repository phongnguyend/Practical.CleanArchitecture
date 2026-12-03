import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";
import {
  UserManager,
  WebStorageStateStore,
  UserManagerSettings,
} from "oidc-client-ts";
import { ActivatedRoute } from "@angular/router";

import { environment } from "../../environments/environment";

@Component({
  template: "<div>Loading ...</div>",
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
})
export class OidcLoginRedirect implements OnInit {
  constructor(private route: ActivatedRoute) {}

  ngOnInit(): void {
    const config = {
      authority: environment.OpenIdConnect.Authority,
      client_id: environment.OpenIdConnect.ClientId,
      redirect_uri: `${environment.CurrentUrl}oidc-login-redirect`,
      userStore: new WebStorageStateStore({ store: window.localStorage }),
      response_mode: "query",
    } as UserManagerSettings;

    const mgr = new UserManager(config);
    mgr.signinRedirectCallback().then(
      () => {
        window.history.replaceState(
          {},
          window.document.title,
          window.location.origin,
        );
        let returnUrl = localStorage.getItem("returnUrl");
        if (returnUrl) {
          localStorage.removeItem("returnUrl");
        } else {
          returnUrl = "/";
        }
        window.location.href = returnUrl;
      },
      (error) => {
        console.error(error);
      },
    );
  }
}
