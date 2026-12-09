import { HttpClient } from "@angular/common/http";
import { Component, OnInit, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";
import * as browser from "../../web-push";
import { ActionIconComponent } from "../shared/action-icon.component";

@Component({
  selector: "app-browser-notifications",
  standalone: true,
  imports: [ActionIconComponent],
  template: `<section aria-label="Browser notifications" class="border-bottom pb-3 mb-3">
    <h2 class="h5">Browser notifications</h2><p role="status">{{ status() }}</p>
    <div class="d-flex flex-wrap gap-2">
      <button type="button" class="btn btn-primary" [disabled]="busy() || !key()" (click)="change(true)"><app-action-icon action="notification" />Enable notifications</button>
      <button type="button" class="btn btn-outline-danger" [disabled]="busy()" (click)="change(false)"><app-action-icon action="delete" />Disable notifications</button>
    </div>
  </section>`,
})
export class BrowserNotificationsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly url = environment.ResourceServer.Endpoint + "notifications/webpush/";
  readonly status = signal("Loading browser notification settings...");
  readonly key = signal("");
  readonly busy = signal(false);

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const status = await firstValueFrom(this.http.get<{ enabled: boolean; publicKey: string }>(this.url + "status"));
      this.key.set(status.enabled && browser.supported() && Notification.permission !== "denied" ? status.publicKey : "");
      this.status.set(status.enabled ? await browser.prepare() : "Browser push delivery is disabled. Configure the VAPID provider to enable it.");
    } catch (error) {
      this.key.set("");
      this.status.set(error instanceof Error ? `Unable to load browser notification settings. ${error.message}` : "Unable to load browser notification settings.");
    }
  }

  async change(enable: boolean): Promise<void> {
    this.busy.set(true);
    try {
      const url = this.url + "subscriptions";
      if (enable) {
        const subscription = await browser.subscribe(this.key());
        try {
          const response = await firstValueFrom(this.http.post<{ id: string }>(url, subscription));
          browser.saveRegistration(response.id);
        } catch (error) {
          await browser.stopBrowserPush();
          throw error;
        }
      } else {
        const id = await browser.stopBrowserPush();
        if (id) {
          await firstValueFrom(this.http.delete(`${url}/${id}`));
        }
      }
      await this.load();
    } catch (error) {
      this.status.set(error instanceof Error ? `Could not update browser notifications. ${error.message}` : "Could not update browser notifications.");
    } finally {
      this.busy.set(false);
    }
  }
}
