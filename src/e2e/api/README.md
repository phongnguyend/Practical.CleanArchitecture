# API end-to-end CI

Each architecture has a GitHub Actions workflow that can run manually, on relevant pushes, or on pull requests:

| Architecture | Workflow | Database migration startup |
| --- | --- | --- |
| Monolith | [E2E API - Monolith](../../../.github/workflows/e2e-api-monolith.yml) | Aspire waits for `ClassifiedAds.Migrator` and the OpenIddict migrator. |
| ModularMonolith | [E2E API - ModularMonolith](../../../.github/workflows/e2e-api-modularmonolith.yml) | Generates migrations for all six module contexts; Aspire waits for both migrators. |
| Microservices | [E2E API - Microservices](../../../.github/workflows/e2e-api-microservices.yml) | Generates migrations for all six service contexts; APIs apply them at startup. Identity Server waits for the OpenIddict migrator. |

Every workflow creates an isolated `phongnguyend` Docker network on its runner, starts the SQL Server, RabbitMQ, and HTML-to-PDF tool stacks, and checks that the tools respond before starting the full Aspire AppHost. Migrations are generated on the runner because the migration directories are excluded from source control.

ModularMonolith and Microservices configure OpenIddict to use their respective Identity databases for users. Their readiness check obtains a token using the seeded development account and queries products, files, configuration groups, users, roles, audit logs, and the Web Push playground. Microservices requests go through its gateway, so missing routes or unavailable downstream APIs prevent the test suites from starting.

The .NET suite runs first, followed by the Node suite (also when the .NET tests fail). Writes and PDF exports are enabled. Notifications use fake providers; live push credentials are not needed. HTTPS uses a temporary trusted development certificate, and file storage/downloads use runner-local directories.

Each workflow uploads test reports and infrastructure/AppHost logs under its architecture-specific `*-api-e2e` artifact, including on failure, and tears down its containers and network. Runs for the same architecture and Git ref cancel superseded runs. Different architectures use separate runners and can execute in parallel.

See [Node API tests](node/README.md) for local Node test configuration.
