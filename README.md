# Try On: an outfit switcher for iPhone

A private web app, added to the iPhone Home Screen, that puts any outfit onto your own photo and
lets you tweak the result.

1. **You**: pick a photo of yourself. It's saved on the phone for next time.
2. **The outfit**: add a screenshot or photo, paste an image, or send one from any app through
   the Share Sheet (see [docs/shortcut-setup.md](docs/shortcut-setup.md)).
3. **Try it on**: the AI dresses you in that outfit. It keeps your face, hair, body, pose,
   background and lighting.
4. **Tweak it**: use one-tap chips ("Shorter", "Better fit", "Match the light", "Shoes…") or
   type any change. Each tweak becomes a new version, and you can go back to any version.
5. **Save**: opens the iOS share sheet, where **Save Image** puts it in Photos.

## How it works

```
iPhone (Home Screen web app)                         Vercel (Next.js)                     Google
┌──────────────────────────────┐   photo + outfit   ┌───────────────────────┐   2 images   ┌──────────────┐
│ Photos, looks and versions   │ ─────────────────▶ │ /api/tryon, /api/edit │ ───────────▶ │ Gemini image │
│ live in IndexedDB on the     │ ◀───────────────── │ passcode-protected    │ ◀─────────── │ model        │
│ phone, never on a server     │     new image      │ daily cap             │   + prompt   │ (Nano Banana)│
└──────────────────────────────┘                    └───────────────────────┘              └──────────────┘
         ▲  inbox                                   ┌───────────────────────┐
         └───────────────────────────────────────── │ /api/inbox            │ ◀── iOS Shortcut (Share Sheet)
                                                    │ private Vercel Blob,  │
                                                    │ auto-deleted ≤ 7 days │
                                                    └───────────────────────┘
```

- **Image model:** Google's Gemini image models. The default is `gemini-nano-banana-2.1`, and the
  **Studio quality** switch uses `gemini-3-pro-image`. One multi-image request sends her photo
  (image 1), the outfit (image 2) and a careful prompt (`lib/prompts.ts`). Tweaks send the
  current version plus her original photo as an identity reference, so her face doesn't drift
  over many edits.
- **Privacy:**
  - Photos are re-encoded on the phone and again on the server, which strips EXIF and GPS data.
  - Results are stored only on the phone.
  - The server keeps nothing except Share-Sheet inbox images, which are private and deleted on
    import or after 7 days.
- **Access:** one passcode (`APP_PASSCODE`) sets a signed cookie that lasts 180 days. Changing the
  passcode logs every device out.
- **Cost guard:** `DAILY_GENERATION_LIMIT`, 60 a day by default.

## Deploy (about 15 minutes)

1. **Get a Gemini API key** at <https://aistudio.google.com/apikey>.
   - Turn billing on for that Google Cloud project. Free-tier data may be used by Google to
     improve products, and paid-tier data isn't.
   - Optional: set a budget alert in Google Cloud Billing.
2. **Import this repo into Vercel** (New Project → pick the repo). The defaults are fine.
3. **Link a Blob store:** in the project, go to **Storage → Create → Blob**, choose
   **Private** access and connect it. This sets `BLOB_READ_WRITE_TOKEN` automatically.
4. **Set environment variables** under Settings → Environment Variables. `.env.example` has the
   full list.

   | Name | Value |
   | --- | --- |
   | `GEMINI_API_KEY` | your key |
   | `APP_PASSCODE` | something memorable but not guessable |
   | `SESSION_SECRET` | `openssl rand -base64 32` |
   | `INBOX_TOKEN` | `openssl rand -base64 32` |
5. **Redeploy**, so the new variables take effect.
6. **On her iPhone:**
   1. Open the URL in Safari and enter the passcode.
   2. Tap **Share → Add to Home Screen**.
   3. Open the app from the icon. It greets her as “Darling” (`PET_NAME` in `lib/brand.ts`) and never asks her anything.
   4. Open **Setup**: tap the settings button (top right), then press and hold the big
      **Settings** title (or go to `/admin`). Follow **“Try On” in her Share Sheet**.
   5. Try a look yourself, then tap **Start fresh** in Setup so she opens an empty dressing room.

   Her Settings page only shows tips for her. Everything technical (Share Sheet URL and token,
   AI status, Start fresh, Log out) is on the Setup page, which nothing links to.

Keep using it from the Home Screen icon. Safari may clear the storage of a plain website after
weeks without use, but it doesn't do that for Home Screen apps.

## Costs

Prices are per generated image at the default 2K size, on Google's paid tier, as of late 2026:

| Mode | Model | Approx. price |
| --- | --- | --- |
| Standard | `gemini-nano-banana-2.1` | ~5¢ |
| Studio quality | `gemini-3-pro-image` | ~13¢ |
| Finding her face (each try-on or tweak) | `gemini-3.5-flash` | well under 1¢ |

Each "Try it on", "Try again" or tweak is one image. **Keep my face** is free (no image is made).
Ten a day is roughly $15–40 a month.
Vercel's Hobby plan and Blob usage should cost nothing at this scale.

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in APP_PASSCODE (and GEMINI_API_KEY, or ENGINE=mock)
npm run dev                  # http://localhost:3000
```

- `ENGINE=mock` uses a free fake engine. It pastes the outfit as an inset and stamps each tweak,
  so you can work on the UI without spending anything.
- Without a Blob token in development, the Share inbox stores files in `./.inbox/`. Test it with:

  ```bash
  curl -F file=@outfit.jpg -H "x-inbox-token: $INBOX_TOKEN" http://localhost:3000/api/inbox
  ```

- Checks: `npm test` (unit tests), `npm run lint`, `npm run typecheck`, `npm run build`.

## Project map

| Path | What |
| --- | --- |
| `components/Studio.tsx` | Home screen: greeting, "You" / "The look" cards, note, Studio quality switch, lookbook |
| `lib/use-studio.ts` | All app state and actions (try on, try again, tweak, versions); the screens only render it |
| `components/PhotoSheet.tsx` | Bottom sheet for choosing, adding, pasting or importing (Share Sheet inbox) photos |
| `components/LookView.tsx` | Result screen: hold to see the original, compare slider, versions, save, tweak chips and composer |
| `app/globals.css` | Design tokens (powder-blue palette, light and dark), glass and shadow utilities |
| `scripts/make-icons.mjs` | Regenerates the app icon and iOS launch screens (`npm run icons`) |
| `lib/prompts.ts` | **The prompts.** Tune these to change how faithful or creative results are |
| `lib/tweaks.ts` | The one-tap tweak buttons: the instruction each one sends, and the name she sees |
| `lib/engines/` | `gemini.ts` (real), `mock.ts` (free), and a shared interface for adding other engines later |
| `lib/store.ts` | IndexedDB storage on the phone |
| `lib/backup.ts`, `lib/backup-merge.ts` | Her private backup: automatic merge-upload after each change, and restore on a new phone |
| `components/HerSettings.tsx` | Her Settings page (`/setup`): Home Screen tip, how to send outfits, a note from you |
| `app/admin/page.tsx` | Hidden Setup page (`/admin`): Share Sheet setup, AI status, Start fresh, Log out |
| `app/api/*` | `tryon`, `edit`, `inbox`, `backup`, `login`/`logout`, `setup-info` |
| `proxy.ts` | Passcode gate. This is Next 16's name for middleware |
| `docs/shortcut-setup.md` | Share Sheet Shortcut, step by step |

## Her backup

Her photos and looks live on her iPhone, and a private copy is kept in the project's Vercel Blob
store (`backup/` in the same store as the Share Sheet inbox). It's only readable through the
passcode-protected `/api/backup` route.

- **Automatic.** A couple of seconds after any change, the phone merges its photos and looks into
  the backup, uploading only images the backup doesn't have yet.
- **Merges, never overwrites.** The backup keeps looks added on another phone. A look deleted on
  her phone is deleted from the backup too. A second phone with nothing on it can't wipe the
  backup.
- **New iPhone:** when the app opens empty and a backup exists, the home screen offers *Bring
  them back*. Setup also has **Back up now** and **Restore to this phone**.
- **Start fresh** (in Setup) clears the phone and the backup, so test looks don't come back.

## Known limits

- **Busy prints, logos and text on clothes** can come out slightly off. Try **Closer to the
  outfit**, **Try again** or **Studio quality**.
- **Her face.** Image models redraw the whole picture, so a small face in a full-length photo can
  come back as someone slightly different. After every try-on (and outfit-only tweaks), the server
  finds her face in her photo and in the result, checks the head is in the same place, aligns
  them on the head and blends her real face back in (`lib/face.ts`). If the pose or framing
  changed, the result is left as the AI made it; **Keep my face** tries again. Tweaks only ever
  see a close-up of her head, never her whole original photo, so they can't copy her old outfit
  back. The log line shows `face=restored` (or why not). `FACE_RESTORE=off` turns it off.
- **Google's safety filters** may refuse some swimwear or lingerie images. The app shows a
  friendly message instead of an error.
- **Model IDs change.** If you see "model wasn't found", update `GEMINI_IMAGE_MODEL` from
  <https://ai.google.dev/gemini-api/docs/models>. No code change is needed.
