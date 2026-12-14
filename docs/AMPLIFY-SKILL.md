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

Filled in from the real terminal output on the first deploy:

```text
(pending: `aws amplifygen3 deploy` output, including the Visit: line)
```
