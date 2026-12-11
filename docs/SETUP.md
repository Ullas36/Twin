# Setting up sign-in and account connections

This guide takes Twin from "works on my laptop" to real users signing in and connecting
their calendar, Jira and GitHub. Each provider takes about 10 minutes. You need to do
these steps yourself, because each one creates an app under your own account.

Run the checker at any point. It tells you what's missing and prints the exact redirect
URIs to paste into each provider's console:

```bash
pnpm --filter @twin/api build && pnpm --filter @twin/api doctor
```

Use **separate apps for development and production**. Each provider pins redirect URIs,
so register `http://localhost:8080/...` in the dev app and `https://api.<your-domain>/...` in the
production one.

## 0. Try it locally first, with no accounts

```bash
cp services/api/.env.example services/api/.env      # leave the OAuth values blank
pnpm --filter @twin/core build
pnpm --filter @twin/api dev                          # API on :8080
pnpm --filter @twin/web dev                          # web on :3000, sign in at /signin with any name
```
"Dev sign-in" works only when `NODE_ENV` is not `production` and no JWKS URL is set. The
API turns it off on its own everywhere else.

## 1. Sign-in (Supabase Auth)

1. Create a project at supabase.com. Choose the region nearest your users, such as Mumbai for India.
2. Go to **Authentication → Sign In / Providers → Email** and make sure it's enabled.
3. Go to **Authentication → Emails → Magic Link** and make the template show the code with `{{ .Token }}`. That way people type a 6-digit code instead of clicking a link, which works much better on phones.
4. Under **Project Settings → API**, copy the project URL and the anon (public) key into:
   - `apps/web/.env.local`: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `apps/mobile/app.json` → `expo.extra.supabaseUrl` and `supabaseAnonKey`
5. API: set `JWT_JWKS_URL=https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` and
   `JWT_ISSUER=https://<project-ref>.supabase.co/auth/v1`. Older projects that sign with the
   legacy shared secret should instead set `JWT_SECRET` to the project's JWT secret.
6. To make someone a campus admin, set `app_metadata` to `{"org":"<uni-id>","twin_role":"admin"}`
   on their user, using the service-role key from a trusted machine. Users can't change `app_metadata` themselves.

## 2. Google Calendar

1. In the Google Cloud Console, create a project, then go to **APIs & Services → Library** and enable the **Google Calendar API**.
2. Under **Google Auth Platform**, set the **Branding** (app name, support email, privacy policy URL) and the **Audience**. Choose External, and add yourself as a test user while the app is in Testing.
3. Under **Data Access**, add the scope `https://www.googleapis.com/auth/calendar.events.readonly`.
4. Go to **Clients → Create client → Web application** and add the redirect URI that `doctor` prints, which ends `/v1/integrations/google/callback`.
5. Put the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
6. Calendar scopes are "sensitive". Before more than 100 users can connect, Google needs to verify the app, which can take a few weeks. Start this early.

## 3. Outlook / Microsoft 365 calendar

1. In the Microsoft Entra admin center, go to **App registrations → New registration**.
2. For supported account types, pick **any organizational directory and personal Microsoft accounts**.
3. Set the redirect URI platform to **Web**, using the URI from `doctor`, which ends `/v1/integrations/microsoft/callback`.
4. Under **Certificates & secrets → New client secret**, copy the value now, because it's only shown once. **Put the expiry date in your calendar.**
5. Under **API permissions → Microsoft Graph → Delegated**, add `Calendars.Read` and `offline_access`.
6. Put the client ID and secret into `MICROSOFT_CLIENT_ID` and `MICROSOFT_CLIENT_SECRET`.

## 4. Jira (Atlassian Cloud)

1. In the Atlassian developer console, go to **Create → OAuth 2.0 integration**.
2. Under **Permissions → Jira API → Configure**, add `read:jira-work`.
3. Under **Authorization → OAuth 2.0 (3LO)**, set the callback URL from `doctor`, which ends `/v1/integrations/atlassian/callback`.
4. Under **Settings**, copy the client ID and secret into `ATLASSIAN_CLIENT_ID` and `ATLASSIAN_CLIENT_SECRET`.
5. Under **Distribution**, switch to *Sharing*. Until you do, only you can connect.

## 5. GitHub

1. On GitHub, go to **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set the authorization callback URL from `doctor`, which ends `/v1/integrations/github/callback`. GitHub allows one callback per app, so use one app for dev and another for prod.
3. Copy the client ID, generate a client secret, and put them into `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
4. Before launch, switch to a GitHub App with read-only Issues and Pull requests permissions (ADR-0004).

## 6. Optional: the cloud planner

Set `ANTHROPIC_API_KEY`. Without it, Twin plans with on-device rules, which always work.

## 7. Production secrets

- Generate `TOKEN_KEY` with `openssl rand -base64 32`. **Losing it disconnects every account**, so keep it in the secret manager and in an offline backup.
- Never commit `.env` files. CI and deploys read secrets from the platform's secret store.
- Run `doctor` against production config before each deploy. It exits non-zero if something is wrong.

## 8. Test the phone app on a real phone

1. Install **Expo Go** from the App Store or Play Store.
2. Phones can't reach `localhost`, so set `expo.extra.apiUrl` in `apps/mobile/app.json` to your laptop's LAN address, for example `http://192.168.1.20:8080`. Then start the API with `WEB_URL` unchanged.
3. Run `pnpm --filter @twin/mobile start` and scan the QR code with the phone.
4. For TestFlight or Play internal testing, run `npx eas build --profile preview`. This needs a free Expo account. Store builds also need an Apple Developer account ($99 a year) and a Google Play developer account ($25 once).
