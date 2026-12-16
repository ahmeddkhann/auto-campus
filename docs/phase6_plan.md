# Phase 6 Plan: Customizable Website

> Created: Dec 15, 2026 · Status: ✅ Complete (Dec 16, 2026) · Expands Phase 6 of [`plan.md`](./plan.md)

## Goal

An admin changes the school's name, logo, colours, images, text and page sections in the admin panel, sees the result before saving, and the public website shows it right after saving. No code change or redeploy.

## Where we are

| Already there | Missing |
| --- | --- |
| `site_settings` table with every column we need, including `social_links`, `custom_sections` and `meta_data` | No public page reads it |
| `/admin/settings` form for name, tagline, colours, contact details and about text | No social links, custom sections or preview |
| Public `school-assets` storage bucket (10 MB, images) | Logo and hero are URL text boxes, not uploads |
| Redesigned home page for laptop and mobile | Its name, text and colours are hard-coded |

**No database migration is needed.**

### Things to know first

1. **Saved values will replace today's look.** The database holds the name "Auto Campus" and the colours `#1d283f` (navy), `#878093` (grey) and `#a0240e` (rust). Once the site reads them, the blue and purple home page changes. See decision 1.
2. **Colours are not validated.** The form accepts any text as a colour. These values will go into the page's CSS, so only `#rrggbb` can be allowed.
3. **Any colour can be picked, including unreadable ones.** White text on a pale colour, or navy text in dark mode, would be hard to read. The theme has to correct for this.

## Decisions (all three recommendations approved Dec 15, 2026)

| # | Question | Recommendation |
| - | -------- | -------------- |
| 1 | Keep the saved name and colours, or reset them to the current design? | **Reset** to "Autocampus", `#1a56db` and `#7e3af2`, so the site looks the same on day one |
| 2 | "Features" and "Made for everyone" describe the software, not a school. Keep them? | **Keep, with an on/off switch each** (on by default). A real school can turn them off and add its own sections |
| 3 | Keep `/admin/settings` beside the new `/admin/website`? | **Replace it** and redirect the old address. Two forms saving the same row would overwrite each other |

## How it works

```
/admin/website form ──(unsaved values)──► live preview
        │ Save
        ▼
site_settings row ──► cached read, tag "site-settings" ──► home, about, admission
        └── saving clears the tag, so the next visit shows the change
```

- **One set of section components** draws both the public site and the preview, so the two cannot drift apart.
- **The settings read is cached** with Next 16's `"use cache"` and `cacheTag`. The save action calls `updateTag`, so visitors get fast pages and changes still appear at once.
- **Colours become CSS variables** on the public layout only. The admin and teacher panels keep their current look.
- **Save means publish.** There is no separate draft; the preview covers that need.

## Steps

Each step works on its own and gets its own commit.

### Step 1: Public pages read the saved settings ✅

- Move home, about and admission into `app/(public)/` with a shared layout for the navbar and footer. Addresses stay the same.
- Add the cached settings read, with safe defaults for empty fields.
- Show the saved name, logo, tagline, about text and contact details. Empty fields are hidden, not shown blank.
- Set the browser title and description from the settings.
- **Done when:** the name, tagline, about text and contact details on all three pages come from the database.

### Step 2: Colour theme ✅

- Accept only `#rrggbb` colours, checked on the server.
- Replace the fixed blue and purple with the primary, secondary and accent variables.
- Pick black or white button text automatically, and lighten brand-coloured text in dark mode.
- **Done when:** a very light, a very dark and the default palette are all readable in light and dark mode.

### Step 3: Website editor with image upload ✅

- Build `/admin/website` with groups for Branding, Colours, Hero, About, Contact and Social links. Redirect `/admin/settings` and update the sidebar.
- Upload the logo (2 MB) and hero image (5 MB) as JPG, PNG or WebP, with the same content check as avatars. SVG stays out because it can carry scripts.
- Each image uploads when picked, which keeps every request under the 16 MB limit. A replaced image is deleted after saving.
- Social links: Facebook, Instagram, YouTube, X and WhatsApp, `https://` only.
- **Done when:** an admin can change everything above without typing an image URL.

### Step 4: Page sections ✅

- Custom sections with a title, text, optional image and one of three layouts: text only, image left, image right. Up to 10.
- Add, remove, and reorder with up/down buttons, which also work on phones and with a keyboard.
- On/off switches for Features, Made for everyone, and the Admissions band (saved in `meta_data`). The Admissions switch hides the band only; the form stays open.
- **Done when:** sections appear on the home page in the saved order.

### Step 5: Live preview ✅

- Show the preview beside the form on laptop, and behind an Edit/Preview tab on mobile.
- Add a laptop/phone width switch and an "unsaved changes" warning.
- **Done when:** typing or picking a colour updates the preview immediately, and the saved site matches it.

### Step 6: Check and document ✅

- Automated tests for colour validation, text contrast and section data.
- Screenshots at 390px, 768px and 1440px, in light and dark mode, with both empty and full settings.
- Confirm that only admins can save or upload.
- Add `not-found.tsx` and `error.tsx`, which the app still lacks.
- Update `progress.md`, `plan.md` and `technical_report.md`.

## Left out on purpose

| Item in the original plan | What we do instead |
| --- | --- |
| Rich text editor for About | Plain text with paragraphs. Avoids a new library and unsafe HTML |
| Embedded map | An "Open in Google Maps" link made from the address |
| Drag and drop | Up/down buttons |
| Programs/classes showcase | A custom section can cover it; add later if wanted |
| "Generate with AI" buttons | Dropped with the old Phase 7 scope |

## Risks

| Risk | How we handle it |
| --- | --- |
| Testing a save changes the live website settings | Ask before any live save, and restore the old values afterwards |
| The build now reads settings from Supabase | The build environment needs the Supabase keys; missing values fall back to defaults |
| Hosting on several servers can leave old pages cached on some of them | Fine on a single server. Needs a shared cache otherwise; check when hosting is chosen |
| The "unsaved changes" warning does not cover the browser Back button inside the app | Browsers do not allow a page to block it. Closing, reloading and in-app links are covered |
| An image is picked but never saved | It stays unused in storage. Harmless; clean up later if it grows |
