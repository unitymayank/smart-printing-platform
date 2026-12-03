# Mchhapo: smart printing for print shops

Mchhapo is a QR-based print request platform for small print shops, built by **Leaf India**.
Customers scan a QR code at the counter, upload files from their phone and send them to the shop.
The shop owner reviews each request and approves it. **Nothing prints until the owner taps Print.**

Live site: https://smart-printing-platform.onrender.com

## Why it exists

Print shops waste time passing files around on WhatsApp, pen drives and email, then fixing
orientation, crop and paper size by hand. Mchhapo moves that work to the customer's phone,
gives each job a pickup code, and keeps the owner in control of what gets printed.

## How it works, step by step

1. The admin creates a shop account for the owner (a trial first, see below).
2. The owner opens a one-time set-password link, chooses a password and logs in.
3. The shop gets a permanent QR code and customer link. The owner puts the QR on the counter.
4. A customer scans the QR. No account or app install is needed.
5. The customer adds files, adjusts them on the phone, picks print options and sends.
6. The customer sees a pickup code. The shop sees the new request on its Requests page.
7. The owner checks the files and taps Print. The request opens on an A4 layout and the
   computer's normal print window appears. The owner picks the printer and confirms.
8. The owner taps "It printed - mark printed", which returns to Requests, then "Ready for pickup".
9. The customer shows the pickup code and collects the prints.

## Customer flow (no account)

- Enter a name (required) and add files. Formats: PDF, JPG, PNG, Word. Up to 5 files, 20 MB each.
- Photo clean-up runs on the phone, not on a server, so it works on budget phones:
  crop, rotate, size slider, "use original photo", and a "clear text" option for scanned pages.
- ID card mode: front and back are placed on one A4 page.
- Choose copies, black and white or colour, single or double sided, and paper size.
- Preview the A4 sheet before sending.
- Send to the shop and get a pickup code.
- If the shop is Offline, the customer is told and cannot send.

## Shop owner flow

- **Requests page**: all requests with pickup code, time, customer name, print options and file links.
  It refreshes on its own every few seconds.
- **Desktop alerts**: optional browser notifications when a new request arrives ("Turn on alerts").
- **Online / Offline switch**: go Offline when the shop is closed or busy. Customers cannot send while Offline.
- **Print**: opens the A4 layout and the browser print window once. "Print again" is available by hand.
  Marking printed returns to the Requests page.
- **Status**: Printed, then Ready for pickup.
- **QR code** page with the permanent QR and customer link.
- **Daily report** of the day's requests.
- **Account** page.
- **Trial notice**: trial shops see "Trial: N days left" on every dashboard page, with the end date
  and the admin's contact email, so they remember to get in touch before it ends.

## Admin flow

- **Closed sign-up.** There is no public registration. Only the admin creates owner accounts.
- The admin enters the owner's business name and email and gets a **one-time set-password link**
  to share with the owner. No password is ever sent or stored in plain text.
- **Trials.** A new account starts as a trial with a set number of days. When the trial ends, a
  scheduled database job (pg_cron, runs every minute) switches the account off.
- **Make permanent.** After the owner pays, the admin taps "Make permanent". There is no Extend button.
- Accounts are requested by email to the address on the login page.

## Privacy and safety

- Uploaded files are stored privately in Supabase Storage. Only the shop owner can open them,
  through short-lived signed links.
- Row level security in Postgres decides who can read or change each row.
- Owners see only their own shop. Admin actions are admin-only and checked in the database.
- Only the public Supabase publishable key is used by the app, read from environment variables.
  No secret keys are in this repository.
- Use dummy files for testing. Do not upload real ID documents to any AI service.

## Tech stack

- Next.js 15 (App Router) with React 19 and TypeScript
- Supabase: Postgres, Auth, Storage, row level security, pg_cron
- Hosting: Render free web service
- On-device image tools in plain JavaScript (crop, rotate, clean-up)
- Optional local print bridge in `bridge/` (Python)
- Design: "Minimalist Editorial", light and dark mode
- Everything runs on free plans.

## Project layout

```
app/            pages and server actions
  dashboard/    owner area: requests, print, QR, reports, account, admin
  p/[code]/     customer upload page
  set-password/ one-time set-password page
lib/            shared helpers (Supabase clients, upload checks)
db/migrations/  SQL files, apply in order (0001 onward)
bridge/         optional local print bridge
public/         static files
```

## Run it yourself (free)

1. Create a free Supabase project.
2. In the Supabase SQL editor, run the files in `db/migrations/` in order.
3. Copy `.env.example` to `.env.local` and fill in the two values from Supabase
   (project URL and publishable key). Never commit real keys.
4. `npm install`, then `npm run dev`.
5. To make yourself admin, set `is_admin = true` on your row in `profiles`.
   `db/migrations/0010_admin.sql` points at the original author's shop code, so change that line to your own.

## Deploy for free on Render

1. Create a Web Service from this repo with the Free instance type.
2. Build command `npm install && npm run build`, start command `npm start`.
3. Add the two environment variables from `.env.example`.
4. Every push to `main` deploys automatically (about 90 seconds).

Free instances sleep when idle, so the first visit after a quiet period can be slow.

## Status and roadmap

Working now: QR upload flow, owner approval, A4 print layout, pickup codes, alerts,
Online/Offline, closed sign-up with one-time links, trials with countdown and Make permanent.

Planned: automatic invite emails from the app (needs a Gmail app password set in hosting settings).
New features are added only when the owner approves them.

## Contact

Want a shop account? Email leafindia018@gmail.com.
