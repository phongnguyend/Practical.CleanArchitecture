# Duende portal tests

Start the Duende identity server with its development database. Use Node.js 24 and run these commands from this directory.

```powershell
npm ci
npx playwright install chromium
Copy-Item .env.example .env
```

Set `E2E_IDENTITY_URL` to the local server URL and set `E2E_USERNAME` and `E2E_PASSWORD` in your ignored `.env` for a development user assigned **Global Administrator**.

```powershell
npm run typecheck
npm test
npm run test:headed
```

The suite checks sign-in, account navigation, mobile layout, search, validation, users, roles and clients, resources, API scopes, grants and backchannel requests. It leaves existing records intact. Screenshots, videos and traces are disabled to avoid capturing account data.

### Additional coverage

The default checks also exercise responsive navigation, keyboard focus, theme persistence, direct access while signed out, directory filters, claim validation and confirmation screens.

- Set `E2E_MEMBER_USERNAME` and `E2E_MEMBER_PASSWORD` for a separate development user without Global Administrator membership to verify HTTP 403 responses.
- Set `E2E_PHONE_WRITES=1` to test adding, changing and removing a phone number on a disposable member with an empty phone field. No SMS is sent.
- Set `E2E_MFA_WRITES=1` only with a **disposable**, password-based member account with MFA off. This test enrolls an authenticator, uses recovery codes and disables MFA. A failed run can leave MFA enabled. CI provisions the member in a fresh database. Set `E2E_PASSWORD_CLIENT_ID` and `E2E_PASSWORD_CLIENT_SECRET` for the local password-grant test client to also check that MFA accounts cannot sign in with a password alone.
- Set `E2E_IDENTITY_WRITES=1` only on a disposable development database to exercise role and scope creation, editing, persistence and deletion. The tests use unique names and clean up their own records in `finally` blocks. An interrupted process can leave records named `PortalTest-...` or `portal.test....`.

Run one feature with `npm test -- tests/administration.spec.ts` or use `npm run test:headed` for the complete visible run.
