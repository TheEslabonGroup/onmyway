# On My Way

**Route aware booking for businesses that drive to their customers.**
A customer picks their neighborhood and sees where the van already is that day.
Times that sit on the van's existing route cost less, because nobody drives across
town for them. The owner gets a tighter day and the customer gets a better price.

Live preview: https://preview-nwht--onmyway.amplify.app · Demo video: _pending_ · Article: _pending_

Built for the AWS **Amplify Your Ideas** hackathon, category **Commercial Potential**
(`#commercial-potential`).

## Who it is for

A solo mobile groomer, house cleaner, window washer or mobile mechanic. Their
calendar is full of driving. A normal booking page offers every open slot as if
they were equal, so a customer across town can take the 10:15 between two stops
on the same street, and the owner loses forty minutes in the van.

The sample shop is **Lupine Mobile Grooming** in **Cedar Hollow**. Both are made
up; the app says so on every page and no real groom is ever booked.

## How it works

1. **Where.** The customer taps their neighborhood on the map.
2. **What.** Full groom, bath and tidy, or a first puppy groom.
3. **When.** For each open slot the app works out the van's detour: the drive
   from the stop before, to you, to the stop after, minus the drive it was already
   making. A detour of 7 minutes or less is **on the way** and is $15 less. The day
   that suits your street best is chosen for you.
4. **Who.** Name, contact, street. The request lands as `requested`; the owner
   confirms it.

`/van` is the van board: every day's stops in driving order on the map, total
driving, and the minutes saved by on the way bookings. Anyone can see the route.
Names, addresses and the confirm and decline buttons show only to a signed in
shop owner.

The route math is in [`src/lib/route.ts`](src/lib/route.ts): pure functions with
tests in [`test/route.test.ts`](test/route.test.ts).

## Architecture

| Piece | What it is |
|---|---|
| Frontend | Vite, React 19, TypeScript. No UI library: one stylesheet and a hand drawn SVG map |
| Hosting | AWS Amplify Gen 3 (`amplify.jsonc`), free Basic plan |
| Database | The Amplify Gen 3 backend: managed Postgres, reached through its Data API |
| Sign in | The backend's built in email and password sign in, for owners only |
| Access rules | Grants and row level security in [`migrations/`](migrations/) |

Who can see what, enforced by the database rather than by the page:

| Data | Visitor (`anon`) | Signed in owner |
|---|---|---|
| `regulars`: weekday, slot, neighborhood of standing appointments | read | read |
| `taken_slots()`: day, slot, neighborhood of live bookings | call | call |
| `bookings`: names, contact, street, notes | insert a request only, never read | read, set status |
| `shop_owners` | none | read own row |

A visitor can insert only the booking columns (never `status`), and only for a day
from tomorrow to 30 days out. One booking per slot is a unique index; a request
on a regular's slot is refused by a trigger.

## Run it

Requires Node 22.12 or later.

```bash
npm install
npm run dev
```

With no backend configured, `npm run dev` uses an in browser stand in that keeps
the same rules (one booking per slot, none on a regular), so the whole flow works
offline. A production build without a backend shows a retry message instead.

All checks (lint, tests, typecheck, build):

```bash
npm run check
```

### With the real backend on your machine

Needs Docker or Finch running, and the AWS CLI v2.

```bash
aws amplifygen3 local run
```

This starts Postgres, the Data API and sign in in one container, applies the
migration, and starts the dev server with the backend's URL and key set.

### Deploy to your own AWS account

```bash
aws login
aws amplifygen3 app list
aws amplifygen3 deploy
aws amplifygen3 deploy -e production
```

`app list` checks your credentials. The first `deploy` goes to the `preview`
environment, creates the backend, applies `migrations/` and prints a `Visit:` URL.

Then make yourself the shop owner. The first command reads the password you type
on standard input:

```bash
aws amplifygen3 backend user create --env production --email you@example.com --email-verified
ID=$(aws amplifygen3 backend user get --env production --email you@example.com --query Id --output text)
aws amplifygen3 db query --env production "insert into public.shop_owners (user_id) values ('$ID')"
```

On the free plan a backend unused for 7 days is paused. To keep it awake, set the
repository variables `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`
(both public, both already in the site's JavaScript) and the `keepalive` workflow
reads the schedule every two days.

## Make it your shop

Everything shop specific is in [`src/config/shop.ts`](src/config/shop.ts): name,
services, prices, slot times, the on the way discount and detour limit, and the
neighborhoods with their map positions. Standing appointments are in
[`src/config/regulars.ts`](src/config/regulars.ts) and seeded by the migration; a
test keeps the two in step.

## Cost

On the Amplify free Basic plan, at contest traffic, it costs $0 a month. The
article lists what each piece uses.

## How it was built

With an AI coding agent, Claude Code, and the AWS Amplify skill from the AWS
Agent Toolkit installed into it (`aws agent-toolkit add-skill --skill-name aws-amplify`).
[`docs/AMPLIFY-SKILL.md`](docs/AMPLIFY-SKILL.md) has the install output and every
decision the skill made.

## License

[MIT](LICENSE)
