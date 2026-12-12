# Vòng quay Ngũ Hành

A five-element wheel (Kim, Mộc, Thủy, Hỏa, Thổ) for the club.

- **One shared link** (the home page). Each person picks their **role**, then their **name**, then spins.
- **One spin per person.** Once someone spins, their name disappears from the list.
- The result is decided **on the server**, so nobody can fake it from the browser.
- **Balanced by role:** each role is spread evenly across the five elements. A person in two roles gets one spin, and the pick balances both roles.
- **/admin** is password-protected and only you can open it. It shows the groups, the role × element balance and the roster import, and lets you allow a re-spin or delete people.

Stack: Next.js on Vercel + Neon Postgres. Both have free tiers.

> The roster lives only in the database, never in this repo. Import it from /admin.

## Deploy

1. Import the repo into Vercel (Add New → Project).
2. Add `ADMIN_PASSWORD` under Settings → Environment Variables.
3. In the **Storage** tab, create a **Neon** database and connect it to the project. Vercel adds `DATABASE_URL`.
4. Redeploy. Environment variables only take effect after a redeploy.
5. Open `/admin`, log in, and import the roster.

## Roster format

One line per person per role:

```
Nguyễn Văn A, 10A6, CHUYÊN MÔN
Trần Thị B, 11A8, PR
Trần Thị B, 11A8, CHUYÊN MÔN   ← same name + class = one person with two roles
```

Importing the same person again only adds new roles; nobody is duplicated.

## Run locally

```bash
cp .env.example .env.local   # fill in DATABASE_URL and ADMIN_PASSWORD
npm install
npm run dev
```

## Where things live

| File | What it does |
| --- | --- |
| `lib/assign.ts` | The balancing algorithm. It runs as one locked SQL transaction. |
| `app/SpinFlow.tsx` | The role → name → wheel flow on the home page |
| `app/api/roster`, `app/api/spin` | Public endpoints. The roster endpoint lists only people who haven't spun, never their results. |
| `app/admin/` | Login, dashboard, roster import, and the actions behind its buttons |
