import { expect, type APIRequestContext, type Locator, type Page, type Response } from '@playwright/test';

export class App {
  api?: APIRequestContext;
  constructor(readonly page: Page, readonly serverRendered = false) {}
  get nav() { return this.page.getByRole('navigation', { name: 'Main navigation' }); }
  get dialog() { return this.page.getByRole('dialog'); }
  action(name: string | RegExp, scope: Page | Locator = this.page) {
    return scope.getByRole('button', { name, exact: typeof name === 'string' })
      .or(scope.getByRole('link', { name, exact: typeof name === 'string' }));
  }
  row(name: string) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // File lists include the original filename beside the record name.
    return this.page.locator('table tbody tr').filter({ has: this.page.getByRole('cell', { name: new RegExp(`^${escaped}(?: \\([^)]*\\))?$`) }) });
  }
  async open(section: string, resource?: string) {
    const loaded = resource && !this.serverRendered ? this.response(resource, 'GET') : undefined;
    await this.nav.getByRole('link', { name: section, exact: true }).click();
    if (loaded) {
      await loaded;
    }
    if (resource && this.serverRendered) {
      await this.waitForPage();
    }
  }
  async waitForPage() {
    await expect(this.page.locator('[data-page-loaded="true"]')).toBeAttached();
    await expect(this.page.getByRole('alert')).toHaveCount(0);
  }
  async reload(resource: string) {
    if (this.serverRendered) {
      await this.page.reload();
      await this.waitForPage();
      return;
    }
    const loaded = this.response(resource, 'GET');
    await this.page.reload();
    await loaded;
  }
  async response(resource: string, method: string): Promise<Response> {
    const response = await this.page.waitForResponse(r => {
      const path = new URL(r.url()).pathname.toLowerCase().replace(/\/$/, '');
      // Next.js canonicalizes trailing slashes with a 308 before the API responds.
      if ([301, 302, 303, 307, 308].includes(r.status())) return false;
      return path.endsWith(`/api/${resource.toLowerCase()}`) && r.request().method() === method;
    });
    expect(response.ok(), `${method} ${resource}: HTTP ${response.status()}`).toBeTruthy();
    return response;
  }
  async save(resource: string, method: 'POST' | 'PUT') {
    if (this.serverRendered) {
      if (!this.api) {
        throw new Error('Server-rendered saves require the API fixture for persisted-data verification.');
      }
      const scope = await this.dialog.count() ? this.dialog : this.page;
      const expected: Record<string, string | boolean> = {};
      for (const [label, property] of Object.entries({ Name: 'name', Key: 'key', 'User Name': 'userName', Description: 'description', Email: 'email', 'Phone Number': 'phoneNumber' })) {
        const field = scope.getByLabel(label, { exact: true });
        if (await field.count()) {
          expected[property] = await field.inputValue();
        }
      }
      const sensitive = scope.getByLabel('Sensitive', { exact: true });
      if (await sensitive.count()) {
        expected.isSensitive = await sensitive.isChecked();
        if (!expected.isSensitive) {
          expected.value = await scope.getByLabel('Value', { exact: true }).inputValue();
        }
      }
      expect(Object.keys(expected).length, 'Save must verify submitted fields').toBeGreaterThan(0);
      await this.action('Save', scope).click();
      let saved: { id: string; [key: string]: unknown } | undefined;
      await expect.poll(async () => {
        const response = await this.api!.get(resource);
        expect(response.ok()).toBeTruthy();
        const data = await response.json();
        const rows = method === 'POST' ? data : [data];
        saved = rows.find((row: Record<string, unknown>) => Object.entries(expected).every(([key, value]) => row[key] === value));
        return Boolean(saved?.id);
      }, { message: 'UI save must persist the submitted values' }).toBe(true);
      return saved!;
    }
    const response = this.response(resource, method);
    await this.action('Save', await this.dialog.count() ? this.dialog : this.page).click();
    return (await response).json();
  }
  async deleteRow(name: string, resource: string, id: string) {
    await this.action('Delete', this.row(name)).click();
    await expect(this.dialog).toContainText(name);
    const removed = this.serverRendered ? undefined : this.response(`${resource}/${id}`, 'DELETE');
    await this.action(/^(Yes|Delete)$/, this.dialog).click();
    await removed;
    await expect(this.dialog).toBeHidden();
    await expect(this.row(name)).toHaveCount(0);
    if (this.serverRendered) {
      if (!this.api) {
        throw new Error('Server-rendered deletes require the API fixture.');
      }
      const response = await this.api.get(resource);
      expect(response.ok()).toBeTruthy();
      expect((await response.json()).some((row: { id: string }) => row.id === id)).toBe(false);
    }
  }
  async history(name: string, resource: string, id: string) {
    if (this.serverRendered && this.api) {
      await expect.poll(async () => {
        const response = await this.api!.get(`${resource}/${id}/auditlogs`);
        expect(response.ok()).toBeTruthy();
        return (await response.json()).length;
      }, { timeout: 30_000, message: 'Audit history must be published before opening the dialog' }).toBeGreaterThan(0);
    }
    const loaded = this.serverRendered ? undefined : this.response(`${resource}/${id}/auditlogs`, 'GET');
    await this.action('View Audit Logs', this.row(name)).click();
    await loaded;
    await expect(this.dialog).toBeVisible();
    await expect(this.dialog).toContainText(/Audit Logs/i);
    await expect(this.dialog.locator('tbody tr').first()).toBeVisible();
    await this.page.keyboard.press('Escape');
    await expect(this.dialog).toBeHidden();
  }
}
