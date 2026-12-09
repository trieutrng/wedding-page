# Wedding Website — Local Editable Project

A local, editable version of the Canva wedding site at
`https://walrus-5z00yd.my.canva.site/`.

The site is a single scrapbook-style page with no build step, plus a small
serverless function for the rolling wishes section. It keeps the template's
photos, stickers, and artwork, rebuilt as clean HTML/CSS so you can customize
it easily. The display and body typefaces are Vietnamese-capable stand-ins for
the original Canva fonts.

## Run it locally

The wishes feature needs a tiny local server. It has no dependencies and needs
Node 18 or newer:

```bash
node server.mjs
```

Then open <http://localhost:8080/>. If port 8080 is busy, pick another one:

```bash
PORT=8090 node server.mjs
```

Wishes submitted locally are written to `.local/wishes.json` (created
automatically and git-ignored). A plain static server such as
`python3 -m http.server 8080` still shows the rest of the site, but the wishes
section will report that the table is unavailable because there is no API. Do not
open `index.html` with a `file://` URL — the web fonts need to be served over
HTTP.

## Project layout

```
.
├── index.html              # Editable page content
├── css/styles.css          # All styles, colors, fonts, responsive rules
├── js/main.js              # Entrance animation config + trigger
├── js/gallery-shuffle.js   # Randomises the gallery order on each visit
├── js/photo-preview.js     # Large photo preview for polaroids, venue, gallery
├── js/wishes.js            # Rolling wish lanes, form, and reading dialogs
├── js/countdown.js         # Wedding date + live countdown in the hero
├── js/record-player.js     # Floating film-reel/SoundCloud playback control
├── server.mjs              # Local server + /api/wishes (JSON file storage)
├── lib/
│   ├── wishes.mjs          # Shared wish validation for both backends
│   └── security.mjs        # Turnstile verification and IP hashing
├── functions/
│   └── api/
│       ├── wishes.js       # Cloudflare Pages Function (KV storage)
│       └── config.js       # Public Turnstile site-key config
├── .local/                 # Local wishes JSON (created by server.mjs, ignored)
├── assets/
│   ├── fonts/              # Self-hosted Vietnamese/Latin font subsets + licences
│   └── images/             # Optimized photos, stickers, paper textures
├── favicon.png
└── source-canva/           # Original Canva export, kept for reference
    ├── index.html
    └── _assets/
```

### About `source-canva/`

This is the original site as exported by Canva. It is a compiled React app, so
its text lives inside a large minified data blob and is not practical to edit.
Keep it for reference, or delete it if you don't need it. It is served at
`/source-canva/` when you run the local server.

## What to edit

Everything visible is in `index.html`. The file is organized with comments for
each section. The main edits:

| What | Where |
| --- | --- |
| Couple names | Hero `<h1>`; contact cards at the bottom |
| Wedding date | The `<time>` in the hero, and the `WEDDING` date in `js/countdown.js` (local midnight) |
| Venue | `.program__date` and the reception card in `index.html` |
| RSVP link | The hero `.button` `href` (currently scrolls to `#contact`) |
| Story paragraph | `.story__text` |
| Venue + map | The venue `.reception-card` and the Google Maps `<iframe>` in `.reception__map` |
| Program times | `.program__list` |
| Wishes copy + form | `.wishes` section in `index.html`; form fields in `#wish-form-dialog` |
| Wishes limits + storage | `lib/wishes.mjs` (shared limits), `server.mjs` (local), `functions/api/wishes.js` (production) |
| Page title + description | `<title>` and `<meta name="description">` in `<head>` |
| Entrance animations | `js/main.js` (start offsets, rotation, stagger per block) |
| Polaroid & venue photos | `.polaroid__photo` and `.reception__photo` in `index.html`; set `data-preview` to the larger image shown in the preview |
| Gallery photos | `.gallery__item` figures in `index.html` (the list is repeated once for the seamless loop) |
| Garden margins | `.garden` in `index.html` and the `.garden__bloom` rules in `css/styles.css` |
| Background song | The SoundCloud iframe `#soundcloud-player` near the bottom of `index.html` (replace the `url=` track link) |

### Photos and artwork

All images are in `assets/images/` with descriptive names:

- `hero-tulips.webp`, `hero-couple.webp`, `flower.webp` — hero collage (the pressed flower is also used as the large garden blooms; the old `star.webp` is no longer used)
- `couple-beach.webp`, `couple-kiss.webp` — story polaroid photos
- `couple-beach-large.webp`, `couple-kiss-large.webp` — larger versions shown in the polaroid preview
- `gallery-01.webp` … `gallery-15.webp` — auto-scrolling photo gallery
- `venue-restaurant.webp` — reception venue photo (the template's `icon-venue.webp`, `icon-shoes.webp`, `icon-lipstick.webp`, `icon-teddy.webp`, and `qr-placeholder.svg` remain in the folder but are no longer used)
- `garden-hedge.svg` — repeating hedge artwork for the garden margins; `flower.webp` is reused as the large pressed blooms
- `car.webp`, `cassette.webp`, `flower.webp`, `tricycle.webp` — stickers
- `torn-paper.webp`, `notes-paper.webp`, `map-paper.webp`, `ticket.webp`, `blue-plaid.webp`, `polaroid-frame.webp`, `program-card.webp`, `wishes-band.webp` — paper/collage decorations

To swap a photo, replace the file with a new image of a similar aspect ratio and
keep the same filename — or change the `src` in `index.html`. The story polaroid
photos can be portrait or landscape; the frame crops them to fill its window.
The hero couple should be a cut-out PNG/WebP with a transparent background for
the scrapbook effect.

### Colors and fonts

Edit the CSS variables at the top of `css/styles.css`:

```css
:root {
  --cream: #f1eee3;
  --ink: #222222;
  --black: #1b1b1b;
  --paper: #f8f1d9;
}
```

The site uses three open-source Google Fonts with Vietnamese glyphs:

- **Pacifico** for the hero couple names and tagline.
- **Mansalva** for the handwritten display text (section titles, date,
  countdown, buttons, and labels).
- **EB Garamond** for the serif body text.

All are self-hosted in `assets/fonts/` as WOFF2 files split into Vietnamese,
Latin Extended, and basic Latin subsets. The browser only downloads the subset
it needs. The body files are metric-scaled to keep the original Canva text
size. Their licences are in `assets/fonts/OFL-Pacifico.txt`,
`assets/fonts/OFL-Mansalva.txt`, and `assets/fonts/OFL-EBGaramond.txt`.

To update the fonts, keep the same family names (`Script`, `Display`, and
`Body`) and replace the files, or edit the `@font-face` blocks at the top of
`css/styles.css`.

## Deploying — wishes on Cloudflare (free)

Everything except the wishes feature is static. The cheapest reliable way to
store and serve wishes is **Cloudflare Pages + Workers KV**; both are free at
wedding scale.

### 1. Commit and push the site

The project is already a Git repository, but the current changes need to be
committed before a Git-hosted deployment will include them:

```bash
git add -A
git commit -m "Add garden margins, hero flowers, and the wishes feature"
```

Create an empty repository on GitHub (or GitLab/Bitbucket), then:

```bash
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

### 2. Create the KV namespace

In the Cloudflare dashboard: **Storage & Databases → KV → Create namespace**.
Name it something like `wedding-wishes`.

### 3. Create the Pages project

**Workers & Pages → Create → Pages → Connect to Git**, then choose the
repository.

- Framework preset: **None**
- Build command: leave empty
- Build output directory: `/` (the repository root)

### 4. Bind the KV namespace

In the Pages project: **Settings → Functions → KV namespace bindings → Add**.

- Variable name: `WISHES`
- KV namespace: `wedding-wishes`
- Add the binding to Production (and Preview if you want preview deployments
  to work too).

### 5. Deploy and verify

Trigger the first deployment, or push another change to `main`. Open the
`*.pages.dev` URL Cloudflare gives you.

1. Scroll to the wishes section — it should say “no wishes yet.”
2. Submit a test wish, reload, and confirm it is still there.
3. In KV you should see one entry per wish named `wish:<uuid>`.
4. Delete the test wish from KV when you are finished.

### Option B — direct upload without GitHub

If you do not want to use Git, Wrangler can upload the folder directly. The
current Wrangler release requires Node.js 22.12 or newer; the local wish server
only needs Node 18+. If you are on Node 20, use the Git route above or upgrade
Node for this step.

```bash
npx wrangler login
npx wrangler pages project create trieuquynh-wedding --production-branch main
npx wrangler pages deploy . --project-name trieuquynh-wedding
```

Then add the `WISHES` KV binding in the project settings exactly as in step 4
and redeploy (`npx wrangler pages deploy . --project-name trieuquynh-wedding`).
The local `.local/` test wishes are git-ignored for Git deployments; for a
direct upload, move or delete `.local/` first so those test wishes are not
uploaded as a static file.

### Custom domain

In the Pages project open **Custom domains → Set up a custom domain**. If the
domain’s DNS is already on Cloudflare, the DNS record and HTTPS certificate are
created automatically.

The free tiers are far above a wedding's traffic: Pages Functions include
100,000 requests/day, and KV includes 100,000 reads/day plus 1,000 writes/day
and 1 GB of storage. Wishes are a few hundred bytes each.

### How wishes are stored

- Locally, `server.mjs` writes a JSON array to `.local/wishes.json`. The folder
  is git-ignored, so test wishes never end up in the repo.
- In production, each wish is a separate KV entry named `wish:<uuid>`. Storing
  one entry per wish means two simultaneous submissions can never overwrite
  each other. GET lists the entries and returns them newest first.
- Each wish has `id`, `name`, `side` (`bride` or `groom`), `message`, and
  `createdAt`. Names are capped at 60 characters, messages at 500, and the API
  returns at most the 500 newest wishes.
- The endpoint validates again on the server, rejects oversized bodies, and
  includes a hidden honeypot field for bots. There is no admin UI and no
  moderation queue; to remove an inappropriate wish, delete its KV entry in the
  Cloudflare dashboard (or edit `.local/wishes.json` locally).
- The rest of the site can be hosted anywhere, but wishes only work where the
  `/api/wishes` function runs. If you already use Netlify or Vercel, the same
  API contract can be ported to a function using Netlify Blobs or another
  key-value store without changing the front end.

## Protecting the wishes form

The endpoint already enforces length limits, a honeypot, and a short-lived
per-IP throttle. For real protection against scripts, add **Cloudflare
Turnstile** (free). It lets anonymous guests confirm they are human without an
account.

### Turnstile setup

1. In Cloudflare, open **Turnstile → Add widget**.
   - Hostnames: your `*.pages.dev` hostname and any custom domain.
   - Widget mode: **Managed** (recommended).
2. Copy the **site key** and **secret key**.
3. Open the Pages project → **Settings → Variables and Secrets** and add:
   - `TURNSTILE_SITE_KEY` — the public site key
   - `TURNSTILE_SECRET` — the secret key (store it as a secret)
   - Optional: `WISH_RATE_LIMIT` (default `20`)
   - Optional: `WISH_RATE_WINDOW_MINUTES` (default `10`)
4. Redeploy. `GET /api/config` returns the public site key; the form loads
   Turnstile only when both keys are configured, and `POST /api/wishes`
   verifies every token with Cloudflare before saving.

If neither key is set, Turnstile is disabled but the rate limit still applies.
If exactly one key is set, POST returns 503 rather than silently allowing
unverified wishes.

To test locally with Cloudflare’s always-pass test keys:

```bash
TURNSTILE_SITE_KEY=1x00000000000000000000AA \
TURNSTILE_SECRET=1x0000000000000000000000000000000AA \
node server.mjs
```

### Per-IP rate limit

Production and the local server apply a fixed-window limit per IP (default 20
submissions per 10 minutes). The address comes from Cloudflare’s
`CF-Connecting-IP` header; only a short-lived hash of it is stored in KV under a
`rate:` key, never the raw address. This is a **backstop**: KV is eventually
consistent, and guests behind venue Wi-Fi share one public IP, so keep the
limit generous. Turnstile is the main defense.

### Blocking or throttling IPs at the edge

Cloudflare exposes the visitor IP, so you can add network-level rules — but
they operate on a Cloudflare **zone**, so attach a custom domain (or use a
domain already on Cloudflare) to the Pages project first. Under
**Security → WAF**:

- **Rate limiting rule:** match `POST` requests to `/api/wishes`, count by IP,
  and block briefly if a single IP sends a burst (for example 20 requests per
  minute). A venue’s shared Wi-Fi may submit several legitimate wishes at
  once, so avoid very low daily caps.
- **Custom rule:** to hard-block a specific address, use an expression such as
  `ip.src eq 203.0.113.10` with the Block action.

IP-only filtering is imperfect: NAT groups many guests together, mobile
networks rotate addresses, and bots can rotate too. Use Turnstile plus the
rate limit, and reserve WAF blocks for obvious abuse.

## Notes

- The content currently uses the template's placeholder names, date, venue, and
  contact details. Replace them with your own.
- The RSVP button links to `#contact` by default. Point it at your RSVP form
  (Google Forms, Typeform, etc.) when you have one.
- The wishes section loads `/api/wishes` when it approaches the viewport and
  renders each wish as a paper note in a rolling lane. A note shows a preview
  of the wish and who sent it; selecting it opens the full message, sender, and
  whether they are a friend of the bride or groom. The **give a wish** button
  opens a native `<dialog>` form; submissions are sent to the API and appear in
  the lanes immediately. Name, side, and message are validated in the browser
  and again on the server. To change the wording, edit `.wishes` /
  `#wish-form-dialog` in `index.html`; to change the limits, edit
  `lib/wishes.mjs` (and the `maxlength` attributes in the form).
- With fewer than 10 wishes the notes roll across one left-moving lane. From 10
  wishes up, they are split alternately across two lanes: the first rolls left
  and the second rolls right. Both lanes pause on hover, on keyboard focus, and
  whenever a wish dialog is open. The loop duplicates are hidden from assistive
  technology, and the content is repeated just enough to fill the viewport, so
  the marquee stays seamless at any width. All wishes returned by the API (up to
  the 500 newest) are shown; the local dev server and the Cloudflare function
  both return newest-first. With reduced motion enabled, the lanes stop and
  become horizontally scrollable instead of moving.
- The entrance motion mirrors the original site: each block springs in from an
  offset with a slight tilt and a stagger, triggered when its section scrolls
  into view. It is disabled automatically for visitors who prefer reduced
  motion. To remove it entirely, delete the `<script src="js/main.js">` tag at
  the bottom of `index.html`.
- Clicking or tapping a polaroid opens its photo in a large, dimmed overlay.
  Close it with the × button, a click/tap on the backdrop or image, or Escape.
  Polaroids are keyboard-focusable; Enter or Space opens the preview. The venue
  photo sits in a white mat and opens its large preview on click; close it the
  same way. The larger `*-large.webp` assets load only when the preview is
  first opened.
- The photo gallery between the story and reception sections scrolls
  horizontally on its own and pauses while hovered, focused, or while a
  preview is open. Each photo sits in a white mat and grows on hover; the cream
  edge padding fades images in and out. Clicking any tile opens it in the large
  preview (closed with the × button, the backdrop, or Escape); the first loop
  half is also keyboard-focusable, and Enter or Space opens it. The gallery
  order is shuffled on every visit by `js/gallery-shuffle.js`, and the
  duplicated loop half is rebuilt to match. The list is repeated once in the
  HTML as a no-JS fallback — keep both copies in sync when adding or removing
  photos.
- The reception section pairs the venue card with an embedded Google Map framed
  like the other paper collage pieces. To point it at a different place, use
  Google Maps' "Share → Embed a map" and replace the iframe `src` (and its
  `title`) in `index.html`.
- On screens wider than the 1200px page, decorative hedge margins fill the
  extra space on the left and right. They are fixed to the viewport and hidden
  entirely at 1200px and below, so the mobile/tablet layout is unchanged. The
  hedge pattern is `assets/images/garden-hedge.svg` (tiled vertically and
  mirrored on the right); the larger pressed flowers are the six
  `.garden__bloom` images in `.garden`. To remove the garden, delete the
  `.garden` block from `index.html` — or hide it with `display: none`.
- The floating film reel at the bottom-right plays the hidden SoundCloud track
  in `#soundcloud-player`. It turns continuously on its own and spins faster
  while the song is playing. To change the song, replace the `url=` value in
  that iframe's `src` with the share link for your track (use the player URL
  from the SoundCloud embed dialog). Playback needs an internet connection; the
  reel rotation is disabled for visitors who prefer reduced motion.
- The original Canva export in `source-canva/` is a compiled app. Some Canva
  service requests (`_api`, `_footer`) fail when it is viewed offline; the page
  itself still renders.
