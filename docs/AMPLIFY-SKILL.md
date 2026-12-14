# How the AWS Amplify skill built this app

The contest asks for proof that the Amplify skill from the AWS Agent Toolkit was
installed and used. This is the record, with the exact commands and their output.

## 1. The skill was installed into the coding agent

```text
$ aws --version
aws-cli/2.43.7 Python/3.15.3 Darwin/27.2.0 source/arm64

$ aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code --region us-east-1 --no-sign-request
  Installed aws-amplify (v3) to Claude Code — ~/.claude/skills.
```

The app was built with an AI coding agent, Claude Code, with this skill installed. The output above is verbatim.
The skill's own `SKILL.md` reports `name: aws-amplify`, `version: 3`. A screenshot of
the agent loading it sits beside this file as `skill-loaded.png` once captured.

The agent loaded the skill by name (`aws-amplify`) at the start of the build and
read its references (`getting-started.md`, `backend-local-setup.md`,
`backend-available.md`, `backend-auth-grants-rls.md`, `backend-auth-data-api.md`,
`backend-page-with-login.md`, `backend-sdk-client.md`, `backend-auth-config.md`,
`backend-auth-policies.md`, `backend-postgres-best-practices.md`,
`backend-environments.md`, `core-routes.md`) before writing the code each one governs.

## 2. What the skill decided, and where it shows in the repo

| The skill's rule or reference | What it changed here |
|---|---|
| "Nothing, or no project: Gen 3 with its database and sign in" | The app is Amplify **Gen 3** (`amplify.jsonc`, `aws amplifygen3`), not Gen 2 |
| `backend-local-setup.md`: scaffold with `local init --type fullstack` | `aws amplifygen3 local init --type fullstack --app onmyway` wrote `amplify.jsonc`, `migrations/` and installed `@aws-amplifygen3/backend-client-js` |
| Backend rule 2: schema changes are new files in `migrations/` | `aws amplifygen3 local migration create --description "route aware booking schema"` made the one migration |
| Backend rule 4: every table is granted, has RLS on and a policy per operation | `migrations/*_route_aware_booking_schema.sql`: column level insert grants for visitors, owner only reads, `(select auth.uid())` in policies |
| `backend-auth-policies.md`: public availability over private rows uses a definer function | `public.taken_slots()` returns day, slot and neighborhood only, never a name or address |
| `backend-page-with-login.md` step 4: inline the backend URL and publishable key with Vite `define` | `vite.config.ts` |
| `core-routes.md`: a single page app needs `spa_fallback`, never a `/*` route | `amplify.jsonc` `"spa_fallback": "/index.html"` so `/van` loads on a reload |
| `backend-auth-config.md`: a `backend.auth` block replaces the defaults, keep `emailAndPassword` on, set `appName` | `amplify.jsonc` `backend.auth` |
| `backend-environments.md`: on the free plan a backend unused for 7 days is paused | `.github/workflows/keepalive.yml`, and the page shows a retry instead of a broken calendar |
| Critical rule 3: production deploys wait for the owner's yes | The first deploy goes to `preview`; production is deployed by the owner |
| Critical rule 5: take URLs from CLI output | The live URL in the README is pasted from the `Visit:` line of `aws amplifygen3 deploy` |

## 3. Deploy log

The first deploy, 2026-12-14, region us-east-2, as printed (account number removed):

```text
$ aws amplifygen3 deploy
Deploying to App "onmyway"
→ App "onmyway" not found in account <account>; creating it...
→ Creating IAM roles for "onmyway"...
Waiting for IAM role to become available...
→ Uploading files
✓ Files uploaded in 0.5s
IAM role still propagating; retrying in 2s (attempt 2/6)
IAM role still propagating; retrying in 3s (attempt 3/6)
DeploymentID 2isf0cpp3j created in Environment preview!
  Visit:    URL Pending
  Monitor:  https://us-east-2.console.aws.amazon.com/amplifygen3/apps/onmyway/deployments/preview/2isf0cpp3j
The deployment URL will be shown once the deployment completes.
  → Queued...
  → In progress...
  ✓ Migrations applied in 21s (1 applied)
  ✓ Built in 3.8s
  ✓ Deployed in 1.2s
  ✓ Deployment succeeded! (28s)
DeploymentID 2isf0cpp3j created in Environment preview!
  Visit:    https://preview-nwht--onmyway.amplify.app
  Monitor:  https://us-east-2.console.aws.amazon.com/amplifygen3/apps/onmyway/deployments/preview/2isf0cpp3j
A new URL can take up to a minute to reach every edge location, so the first visitors may see intermittent errors. No action is needed.
✓ Backend READY on branch source-upload: 1 migration applied (20261214055944_route_aware_booking_schema); /health answers 200
✓ https://preview-nwht--onmyway.amplify.app answers 200 after 1s
Warning: Security lint NOT run: row level security on the migrated tables was not checked.
  Why: The lint runs psql in the local backend image, and this machine has no verified one for this app yet. The first db lint pulls the image once, and every deploy after it lints without a pull. To lint without a container, use a psql 16+ on this machine: set AWS_AMPLIFY_PSQL_BIN to its path, which every deploy reads, or pass --psql <path> to 'aws amplifygen3 db lint --env preview'.
  Run it: aws amplifygen3 db lint --env preview
```

The security lint the CLI mentions needs a local Postgres client or Docker, which
this machine does not have. The same rules were checked instead against the live
Data API as a signed out visitor, 2026-12-14:

| Check | Expected | Got |
|---|---|---|
| Read `regulars` | 200, 15 rows | 200, 15 |
| Call `taken_slots()` | day, slot, neighborhood only | `[{"day","slot","zone"}]` |
| Request an open slot tomorrow | 201 | 201 |
| Request the same slot again | refused | 409 `WRITE_CONFLICT` |
| Request a regular's slot | refused | 409 `WRITE_CONFLICT` |
| Request a past day | refused | 409 `WRITE_CONFLICT` |
| Insert with `status: confirmed` | refused | 401 `42501` |
| Read `bookings` | refused | 401 `42501` |
| Read `shop_owners` | refused | 401 `42501` |

## 4. Production

2026-12-14, after the owner's go-ahead (critical rule 3), `aws amplifygen3 deploy -e production`:

```text
DeploymentID 1zxrtk260n created in Environment production!
  ✓ Migrations applied in 22s (1 applied)
  ✓ Deployment succeeded! (31s)
  Visit:    https://onmyway.amplify.app
✓ Backend READY on branch production: 1 migration applied (20261214055944_route_aware_booking_schema); /health answers 200 after 1s
✓ https://onmyway.amplify.app answers 200 after 2s
```

Production has its own database. The same signed out checks were run there
without creating rows: regulars read (15), `taken_slots()` empty, a past day 409,
a visitor set status 401, bookings and shop owners unreadable (401).
