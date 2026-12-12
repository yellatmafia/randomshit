# Vòng quay Ngũ Hành

A five-element wheel (Kim, Mộc, Thủy, Hỏa, Thổ) for the club.

- Each member gets a **personal link** and **one spin**.
- The result is decided **on the server**, so nobody can fake it from the browser.
- **Balanced by role:** within each role, the five elements never differ by more than 1. Ties are broken by the overall count, then at random.
- **/admin** is password-protected and only you can open it. It shows the groups, the role × element balance, every member's link, and buttons to allow a re-spin or delete a member.

Stack: Next.js (App Router) on Vercel + Neon Postgres. Both have free tiers.

## Deploy (about 10 minutes)

1. **Put the code on GitHub.** Create a new repo and push this folder (or drag the files into GitHub's "upload files" page).
2. **Import it into Vercel.** On vercel.com, choose Add New → Project, pick the repo, then click Deploy.
3. **Add the database.** In the Vercel project, open the **Storage** tab, choose Create Database, pick **Neon** (Postgres) on the free plan, and connect it to this project. Vercel adds `DATABASE_URL` for you.
4. **Set your admin password.** Go to Settings → Environment Variables and add `ADMIN_PASSWORD` with a long password.
5. **Redeploy.** Go to Deployments, open the ⋯ menu on the latest deployment, and choose Redeploy. Environment variables only take effect after a redeploy.
6. **Go to `https://<your-app>.vercel.app/admin`** and log in. The database table is created automatically.

## Using it

1. In **Add members**, paste the roster as `Name, Role`, one per line. You can also paste two columns straight from a sheet.
2. Click **Copy all links**, then send each person **their own** link only.
3. Watch the dashboard fill up. **Allow re-spin** clears one person's result if someone needs a redo.

## Run locally

```bash
cp .env.example .env.local   # fill in DATABASE_URL and ADMIN_PASSWORD
npm install
npm run dev                  # http://localhost:3000/admin
```

## Where things live

| File | What it does |
| --- | --- |
| `lib/assign.ts` | The balancing algorithm. It runs as one locked SQL transaction. |
| `app/api/spin/route.ts` | The spin endpoint |
| `app/s/[token]/` | The member's wheel page |
| `app/admin/` | Login, dashboard, and the actions behind its buttons |
| `lib/elements.ts` | Names, Hán characters, and colours of the five elements |
