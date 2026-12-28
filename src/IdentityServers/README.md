# Identity Server Docker stacks

Duende and OpenIddict have independent Compose stacks. Choose one provider; both
use port 9000 by default. Application Compose stacks no longer start Identity Server.

1. Start the chosen application stack and run its database migrations first.
   SQL Server must be reachable from Docker (the application stacks publish port 1433).
2. In `Duende` or `OpenIddict`, copy `.env.example` to `.env`.
3. Set `CLASSIFIEDADS_CONNECTION_STRING` to the same user database used by your
   application: Monolith's `ConnectionStrings__ClassifiedAds`, ModularMonolith's
   `Modules__Identity__ConnectionStrings__Default`, or the Microservices Identity
   service database. Replace container-local `Server=db` with an address reachable
   from this separate stack, such as `Server=host.docker.internal`.
4. Configure `IDENTITYSERVER_CONNECTION_STRING` and `IDENTITYSERVER_DB_HOST` for
   the provider's identity database. The migrator creates/migrates this database;
   it does not migrate the application user database.

From the selected provider directory:

```powershell
# Build locally and start:
docker compose up --build -d
# Or use images published by the dedicated CI workflow:
docker compose pull
docker compose up --no-build -d
```

The identity server starts after its migrator succeeds. View logs with
`docker compose logs -f migrator identityserver`. Each provider has separate
Compose-managed log and data-protection-key volumes.

The application stacks already use `http://host.docker.internal:9000` as their
Identity Server authority. If you change `IDENTITYSERVER_PORT`, update those
consumer URLs and the registered client redirect URLs as appropriate. Choose
one provider at a time unless you configure distinct ports and clients.

These settings retain the existing local HTTP development configuration.
`IDENTITYSERVER_IMAGE` and `IDENTITYSERVER_MIGRATOR_IMAGE` can override the GHCR
images, for example to select the `build` tag or a specific commit SHA.

Dedicated workflows are `docker-build-identityserver-duende.yml` and
`docker-build-identityserver-openiddict.yml`. They build both server and migrator;
only `master` and `build` publish images.

## Account and administration portals

Open the running identity server at its root URL. Signed-in users can manage their own account. The administration pages require membership in **Global Administrator** in the application user database. A seeded username alone does not grant access.

Both providers use ASP.NET Identity's `IEmailSender` for account mail. The default fallback does not send messages. Register a delivery implementation to enable password reset emails. OpenIddict's phone verification requires an SMS integration. The OpenIddict startup seeder updates built-in applications and scopes, so edit the seed definitions for persistent changes to those records.

Each provider has a standalone Playwright suite. See the [Duende instructions](Duende/e2e/README.md) and [OpenIddict instructions](OpenIddict/e2e/README.md).

## User devices

Open **My account > Devices** at `/Identity/Account/Manage/Devices` on either
identity server. You can rename, revoke and restore your own registrations.
**Download data** includes device details, timestamps and the last IP address
observed by the server. Deleting the user cascades to their registrations.

The application owns the `UserDevices` table. Use the existing application
migrator or Identity service migrations before starting the identity server.
For an existing local migration history, generate `AddUserDevices` from the
appropriate project directory and review it before applying it. Generated
migration directories are ignored in this repository.

| Project under `src` | Migration command |
| --- | --- |
| `Monolith/ClassifiedAds.Migrator` | `dotnet ef migrations add AddUserDevices --context AdsDbContext -o Migrations` |
| `ModularMonolith/ClassifiedAds.Migrator` | `dotnet ef migrations add AddUserDevices --context IdentityDbContext -o Migrations/IdentityDb` |
| `Microservices/Services.Identity/ClassifiedAds.Services.Identity.Api` | `dotnet ef migrations add AddUserDevices --context IdentityDbContext -o Migrations/IdentityDb` |

The identity server records the sign-in browser using a persistent cookie.
Each web or mobile app also registers its installation through authenticated
`POST /api/me/devices`. The same physical phone can have several entries.
The database assigns each record an ID. Reusing the same installation identifier
for the same account updates the existing record and preserves a custom name.
Clearing site or app storage can create a new registration.

Use `GET /api/me/devices` to list your registrations, `PUT /api/me/devices/{id}`
with a `deviceName` to rename one, and `DELETE /api/me/devices/{id}` to revoke it.
Revocation freezes registration updates until restored in My account. It does
not invalidate sessions, revoke tokens or change push subscriptions.
Device names, platforms and installation identifiers are informational and
must never authorize access.

The Node device lifecycle test requires both `API_ALLOW_WRITES=1` and
`API_DEVICE_WRITES=1`. Use a disposable account because it retains a revoked
registration. The identity portal tests use the separate member account.
