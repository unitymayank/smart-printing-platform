# Mchhapo: smart printing for print shops

Mchhapo is a QR-based print request platform for small print shops, built by **Leaf India**.
Customers scan a QR code at the counter, upload their files and send them to the shop.
The shop owner reviews each request and approves it. Nothing prints until the owner taps Print.

Live site: https://smart-printing-platform.onrender.com

## What it does

**For the customer (no account needed)**
- Scan the shop's QR code, or open the shop link.
- Enter a name and add files (PDF, JPG, PNG, Word). Up to 5 files, 20 MB each.
- Photos are cleaned up on the phone: crop, rotate and a "clear text" option for scanned pages. This runs on the device, so it works on budget phones.
- Pick copies, black and white or colour, single or double sided, paper size.
- ID cards: front and back are placed on one A4 page.
- Preview the A4 sheet, then send to the shop and get a pickup code.

**For the shop owner**
- A Requests page that updates on its own, with optional desktop alerts for new requests.
- Review each file, then tap Print. The request opens on an A4 layout and the computer's normal print window appears. Pick your printer and confirm. No extra software is needed.
- Mark printed, then Ready for pickup. Customers see the status with their pickup code.
- Online / Offline switch for the shop.
- Permanent QR code and customer link, daily report, account page.
- Trial accounts show "Trial: N days left" on every dashboard page.

**For the admin**
- Sign-up is closed. The admin creates owner accounts and gives each owner a one-time set-password link. No password is ever sent.
- Trial accounts, with "Make permanent" after payment. Expired trials switch off by themselves (a scheduled database job runs every minute).

## Privacy

- Uploaded files are stored privately. Only the shop owner can open them, using short-lived signed links.
- Row level security in the database controls who can read what.
- Dummy files only are used in tests. Do not upload real ID documents to any third-party AI service.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- Supabase: Postgres, Auth, Storage, row level security, pg_cron
- Hosting: Render free web service
- Optional local print bridge in `bridge/` (Python)
- Everything runs on free plans.

## Project layout

```
app/          pages and server actions (landing, login, dashboard, print, customer page /p/[code])
lib/          shared helpers (Supabase clients, upload checks)
db/migrations SQL files, apply in order (0001 onward)
bridge/       optional local print bridge
public/       static files
```

## Run it yourself (free)

1. Create a free Supabase project.
2. In the Supabase SQL editor, run the files in `db/migrations/` in order.
3. Copy `.env.example` to `.env.local` and fill in the two values from Supabase (project URL and publishable key). Only the public publishable key is used. Never commit real keys.
4. `npm install`, then `npm run dev`.
5. Make your own admin: after creating your first account, set `is_admin = true` on your row in `profiles` (see `db/migrations/0010_admin.sql`; it points at the original author's shop, so change that line to your own).

## Deploy for free on Render

1. Create a Web Service from this repo (Free instance type).
2. Build command `npm install && npm run build`, start command `npm start`.
3. Add the two environment variables from `.env.example`.
4. Every push to `main` deploys automatically.

Free instances sleep when idle, so the first visit after a quiet period can take a little while.

## Contact

Want a shop account? Email leafindia018@gmail.com.
