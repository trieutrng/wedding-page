# Wedding Website — Local Editable Project

A local, editable version of the Canva wedding site at
`https://walrus-5z00yd.my.canva.site/`.

The site is a single static page with no build step. It uses the original
template's fonts, photos, stickers, and scrapbook artwork, rebuilt as clean
HTML/CSS so you can customize it easily.

## Run it locally

From this folder:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080/>. (If 8080 is busy, use any other port,
for example `python3 -m http.server 3000`, and open that port.)

Any static server works (`npx serve`, VS Code Live Server, etc.). Do not open
`index.html` with a `file://` URL — the web fonts need to be served over HTTP.

## Project layout

```
.
├── index.html              # Editable page content
├── css/styles.css          # All styles, colors, fonts, responsive rules
├── js/main.js              # Entrance animation config + trigger
├── js/gallery-shuffle.js   # Randomises the gallery order on each visit
├── js/photo-preview.js     # Large polaroid hover preview
├── js/record-player.js     # Floating film-reel/SoundCloud playback control
├── assets/
│   ├── fonts/              # Fonts extracted from the original Canva export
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
| Date + venue | Hero `.hero__date`; program band `.program__date` |
| RSVP link | The `.button` `href` (currently scrolls to `#contact`) |
| Story paragraph | `.story__text` |
| Venue + map | The venue `.reception-card` and the Google Maps `<iframe>` in `.reception__map` |
| Program times | `.program__list` |
| Gift registry copy | `.registry__copy` |
| QR code | Replace `assets/images/qr-placeholder.svg` or update the `<img>` path |
| Phone / email | `.contact-card` links (`tel:` and `mailto:`) |
| Page title + description | `<title>` and `<meta name="description">` in `<head>` |
| Entrance animations | `js/main.js` (start offsets, rotation, stagger per block) |
| Polaroid & venue photos | `.polaroid__photo` and `.reception__photo` in `index.html`; set `data-preview` to the larger image shown in the preview |
| Gallery photos | `.gallery__item` figures in `index.html` (the list is repeated once for the seamless loop) |
| Background song | The SoundCloud iframe `#soundcloud-player` near the bottom of `index.html` (replace the `url=` track link) |

### Photos and artwork

All images are in `assets/images/` with descriptive names:

- `hero-tulips.webp`, `hero-couple.webp`, `star.webp` — hero collage
- `couple-beach.webp`, `couple-kiss.webp` — story polaroid photos
- `couple-beach-large.webp`, `couple-kiss-large.webp` — larger versions shown in the polaroid hover preview
- `gallery-01.webp` … `gallery-15.webp` — auto-scrolling photo gallery
- `venue-restaurant.webp` — reception venue photo (the template's `icon-venue.webp`, `icon-shoes.webp`, `icon-lipstick.webp`, and `icon-teddy.webp` remain in the folder but are no longer used)
- `car.webp`, `cassette.webp`, `flower.webp`, `tricycle.webp` — stickers
- `torn-paper.webp`, `notes-paper.webp`, `map-paper.webp`, `ticket.webp`, `blue-plaid.webp`, `polaroid-frame.webp`, `program-card.webp`, `registry-band.webp` — paper/collage decorations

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

The typewriter display font and serif body font are in `assets/fonts/` and were
extracted from the original Canva export. Use them only as permitted by your
Canva template/licence.

## Deploying

Upload the root-level files (`index.html`, `css/`, `assets/`, `favicon.png`) to
any static host — Netlify, Vercel, GitHub Pages, Cloudflare Pages, or plain web
hosting. No build command is needed.

## Notes

- The content currently uses the template's placeholder names, date, venue, and
  contact details. Replace them with your own.
- The QR code is an `SVG` placeholder. Generate your real QR code and replace
  `assets/images/qr-placeholder.svg` (or change the `src` to a `.png`).
- The RSVP button links to `#contact` by default. Point it at your RSVP form
  (Google Forms, Typeform, etc.) when you have one.
- The entrance motion mirrors the original site: each block springs in from an
  offset with a slight tilt and a stagger, triggered when its section scrolls
  into view. It is disabled automatically for visitors who prefer reduced
  motion. To remove it entirely, delete the `<script src="js/main.js">` tag at
  the bottom of `index.html`.
- Hovering (or keyboard-focusing) a polaroid shows its photo in a large,
  dimmed overlay. Click the polaroid to pin the preview, then click elsewhere
  or press Escape to close it. The venue photo sits in a white mat and opens
  its large preview on click; close it with the × button, a click on the
  backdrop, or Escape. The larger `*-large.webp` assets load only when the
  preview is first opened.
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
- The floating film reel at the bottom-right plays the hidden SoundCloud track
  in `#soundcloud-player`. It turns continuously on its own and spins faster
  while the song is playing. To change the song, replace the `url=` value in
  that iframe's `src` with the share link for your track (use the player URL
  from the SoundCloud embed dialog). Playback needs an internet connection; the
  reel rotation is disabled for visitors who prefer reduced motion.
- The original Canva export in `source-canva/` is a compiled app. Some Canva
  service requests (`_api`, `_footer`) fail when it is viewed offline; the page
  itself still renders.
