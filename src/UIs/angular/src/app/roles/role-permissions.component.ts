import { HttpClient } from "@angular/common/http";
import { Component, Input, OnChanges, computed, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { environment } from "../../environments/environment";
import { ActionIconComponent } from "../shared/action-icon.component";

type Group = { name: string; permissions: { key: string; label: string }[] };
type Grants = { groups: Group[]; permissions: string[] };

@Component({
  selector: "app-role-permissions",
  standalone: true,
  imports: [ActionIconComponent],
  styleUrl: "./role-permissions.component.css",
  template: `
    <section class="role-permissions" aria-label="Role permissions">
      <div class="permission-actions">
        <h2 class="h5 mb-0 me-auto">Permissions</h2>
        <button class="btn btn-outline-secondary" type="button" [disabled]="busy() || dirty(grants())" (click)="load()">
          <app-action-icon [action]="grants() ? 'refresh' : 'roles'" />{{ grants() ? 'Reload permissions' : 'Manage permissions' }}
        </button>
      </div>
      @if (grants(); as data) {
        <div class="permission-tools">
          <input type="search" class="form-control" aria-label="Filter permissions" placeholder="Find a group or permission"
            [value]="query()" (input)="query.set($any($event.target).value)" />
        </div>
        @if (!groups().length) {
          <p>No matching permissions.</p>
        }
        <div class="permission-grid">
          @for (group of groups(); track group.name) {
            <fieldset [disabled]="busy()">
              <legend>{{ group.name }}<span aria-hidden="true" class="permission-count">{{ count(group) }} / {{ group.permissions.length }}</span></legend>
              <label class="fw-semibold"><input type="checkbox" [checked]="all(group.visible)" (change)="toggle(group.visible, $event)" /> {{ group.visible.length === group.permissions.length ? "Select all" : "Select matches" }}</label>
              @for (item of group.visible; track item.key) {
                <label><input type="checkbox" [checked]="selected().has(item.key)" (change)="toggle([item], $event)" /> {{ item.label }}</label>
              }
            </fieldset>
          }
        </div>
        <div class="permission-actions permission-footer">
          <span class="permission-count">{{ selected().size }} selected</span>
          <span class="me-auto">{{ dirty(data) ? 'Unsaved changes' : 'No pending changes' }}</span>
          @if (dirty(data)) {
            <button class="btn btn-outline-secondary" type="button" [disabled]="busy()" (click)="discard(data)">
              <app-action-icon action="cancel" />Discard changes
            </button>
          }
          <button class="btn btn-primary" type="button" [disabled]="busy() || !dirty(data)" (click)="save(data)">
            <app-action-icon action="save" />Save permissions
          </button>
        </div>
      }
      <p class="mb-0 mt-2" role="status">{{ busy() ? 'Please wait...' : message() }}</p>
    </section>
  `,
})
export class RolePermissionsComponent implements OnChanges {
  @Input() roleId?: string;
  private http = inject(HttpClient);
  grants = signal<Grants | null>(null);
  selected = signal(new Set<string>());
  busy = signal(false);
  message = signal("");

  query = signal("");
  groups = computed(() => {
    const search = this.query().trim().toLowerCase();
    return (this.grants()?.groups ?? []).map(group => ({
      ...group,
      visible: group.permissions.filter(item => (group.name + " " + item.label).toLowerCase().includes(search)),
    })).filter(group => group.visible.length > 0);
  });

  count(group: Group) {
    return group.permissions.filter(item => this.selected().has(item.key)).length;
  }

  discard(data: Grants) {
    this.selected.set(new Set(data.permissions));
    this.message.set("");
  }

  ngOnChanges() {
    this.query.set("");
    this.grants.set(null);
    this.message.set("");
  }

  all(items: Group["permissions"]) {
    return items.every(item => this.selected().has(item.key));
  }

  dirty(data: Grants | null) {
    return !!data && (data.permissions.length !== this.selected().size || data.permissions.some(key => !this.selected().has(key)));
  }

  toggle(items: Group["permissions"], event: Event) {
    const next = new Set(this.selected());
    for (const item of items) {
      if ((event.target as HTMLInputElement).checked) {
        next.add(item.key);
      } else {
        next.delete(item.key);
      }
    }
    this.selected.set(next);
    this.message.set("");
  }

  load() {
    return this.request();
  }

  save(data: Grants) {
    return this.request(data);
  }

  private async request(current?: Grants) {
    const id = this.roleId;
    if (!id || this.busy()) {
      return;
    }
    this.busy.set(true);
    const url = `${environment.ResourceServer.Endpoint}roles/${id}/permissions`;
    try {
      if (current) {
        const permissions = Array.from(this.selected());
        await firstValueFrom(this.http.put(url, { permissions, expectedPermissions: current.permissions }));
        if (id === this.roleId) {
          this.grants.set({ ...current, permissions });
          this.message.set("Permissions saved.");
        }
      } else {
        const data = await firstValueFrom(this.http.get<Grants>(url));
        if (id === this.roleId) {
          this.grants.set(data);
          this.selected.set(new Set(data.permissions));
          this.message.set("");
        }
      }
    } catch {
      this.message.set("Check your access and reload permissions before trying again.");
    } finally {
      this.busy.set(false);
    }
  }
}
