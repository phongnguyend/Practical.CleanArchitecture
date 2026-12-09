import { Component, OnInit, inject } from "@angular/core";
import { HttpClient, HttpErrorResponse } from "@angular/common/http";
import { ActivatedRoute, Router } from "@angular/router";
import { firstValueFrom, timeout } from "rxjs";
import { environment } from "../../environments/environment";

@Component({
  standalone: true,
  selector: "app-open-notification",
  template: `<p role="status">Opening notification...</p>`,
})
export class OpenNotificationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get("deliveryId");
    if (id && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      try {
        await firstValueFrom(this.http.put(environment.ResourceServer.Endpoint + `notifications/webpush/deliveries/${id}/opened`, {}).pipe(timeout(5000)));
      } catch (error) {
        if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)) {
          return;
        }
        // Tracking failure must not prevent opening Notifications.
      }
    }
    await this.router.navigateByUrl("/notifications", { replaceUrl: true });
  }
}
