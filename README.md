# Studio site

The De Olmsted website (High End Shoe Design). All markup, CSS and JS are original. Images and video are the client's Phase 1 product media. Some copy, the logo and the fonts are still placeholders.

Built with [Eleventy](https://www.11ty.dev/) 3 and Nunjucks templates. No front-end framework and no JavaScript added to pages beyond `src/js/main.js`. Needs Node 18 or newer.

```bash
npm install     # first time only
npm run dev     # serve at http://localhost:5173 with live reload
npm run build   # build the site into dist/
```

`dist/` is the deployable site. Upload it to any static host (Netlify, Cloudflare Pages, Vercel, a plain web server). Links are root-relative (`/work/`, `/assets/…`), so preview it through `npm run dev` or a web server rather than opening the file directly.

## Project structure

```
content/site.json        all text, links, image paths (each top-level key is a template variable)
eleventy.config.js       build config: loads content, copies files, processes images
src/
  index.njk              homepage
  work.njk               Work page (featured project grid)
  product.njk            one page per entry in products, at /work/<slug>/
  stub.njk               generates the placeholder pages listed in stubPages
  _includes/
    layouts/base.njk     <head>, menu, footer, dialogs, cookie banner
    partials/            header, nav, dialogs, card (macro), link (macro)
  css/                   tokens.css (design settings), base.css, components/
  js/main.js             all behavior
  assets/                images/, brand/ (logo, favicon), fonts/, video/
dist/                    build output (generated; don't edit)
```

Edits to `content/site.json` reload live, including new top-level keys (the build config reloads whenever the file changes).

## Where to change things

| To change…                   | Edit                                           |
| ---------------------------- | ---------------------------------------------- |
| Any text, link or image path | `content/site.json`                            |
| Images                       | drop files in `src/assets/images/`, point to them in `site.json` |
| Logo                         | replace `src/assets/brand/logo.svg` (or set `site.logo`) |
| Favicon                      | `src/assets/brand/favicon.svg` (re-render the PNGs from it; commands inside) |
| Fonts                        | `src/css/fonts.css` + `--font-*` in `src/css/tokens.css` |
| Colors / spacing             | `src/css/tokens.css`                           |
| Markup                       | `src/index.njk`, `src/_includes/` (Nunjucks)   |
| Build settings               | `eleventy.config.js`                           |
| Behavior                     | `src/js/main.js`                               |

### Content (`content/site.json`)
- **hero**: `slides` is a list of `{ "image", "alt", "motion" }` entries that crossfade in order. `motion` is optional: `zoom-in`, `zoom-out`, `pan-left`, `pan-right` or `none` (without it, slides cycle through those four) (add, remove or reorder freely; one slide means no slideshow). `slideSeconds` is how long each slide stays up; the fade length is `--hero-fade` in `src/css/tokens.css`. Set `video` to a path like `/assets/video/hero.mp4` to play a full-screen, muted, looping video instead of the slides. `poster` is the still image shown while the video loads (falls back to the first slide).
- **nav.primary**: links shown inline in the desktop header and in the menu panel (with optional `children`). **nav.additional**: the small links under the search field in the menu.
- **modules**: the stacked project cards, rendered in order. Reorder, add or remove freely.
  - `{"type": "single", "align": "center" | "left" | "right", "card": {...}}`: one large card. Every other single card gets a gentle parallax drift.
  - `{"type": "double", "overlap": "down-up" | "up-down", "cards": [{...}, {...}]}`: two cards that overlap on a diagonal. The overlap proportions are picked automatically from the two cards' orientations. The second card sits behind the first, and hovering it brings it to the front.
  - Optional `"emphasis": "second"` on a horizontal + vertical pair makes the second (vertical) card the large one.
  - In pairs, the second card sits on top of the first; hovering the first card's visible part brings its full image forward.
  - Card fields: `title`, `info` (small uppercase line beside the title; leave empty for a title-only label), `href`, `image`, `alt`, and `orientation` (`horizontal` or `vertical` 3:4).
- **work**: the Work page (`/work/`). `projects` is a list of `{ "title", "info", "href", "image", "alt", "orientation" }` cards shown in a staggered grid, in order. Vertical cards take 4 columns × 4 rows, horizontal ones 4 × 3. Vertical cards alternate their image between the right and left of their space automatically, and the mix of heights produces the irregular stacking. Each card fades in and rises as it scrolls into view. `subnav` is the list of links in the bar under the header (Craft / Alma Mater / Spartan); the one matching the current page is highlighted. To show that bar on a placeholder page, give its `stubPages` entry `"subnav": "work"`.
- **products**: one page per product at `/work/<slug>/`. `title` sits top-left over a full-screen `hero` image (`{ "image", "alt" }`); the header floats over it in white and turns solid once you scroll past. `description` is a list of paragraphs. `blocks` is the scroll sequence, top to bottom:
  - `{"type": "description"}`: where the description text goes.
  - `{"type": "image", "size", "image", "alt"}`: one image at its own shape. `size` is `narrow` (56rem, centered; add `"align": "left"` or `"right"` to push it to one side of the column), `wide` (the full 96rem column) or `full` (edge to edge).
  - `{"type": "pair", "images": [{ "image", "alt" }, { "image", "alt" }]}`: two 3:4 images side by side (stacked on phones).
  - `{"type": "video", "video", "poster", "size"}`: a muted, looping video, edge to edge by default; `"size": "wide"` keeps it to the 96rem column (better for low-resolution clips).
  Remove a product's entry from `stubPages` once it has a `products` entry.
- **footer.links / footer.legal**: each entry takes either `href` (with an optional `"external": true`) or `dialog` (`"newsletter"` or `"inquiry"`), which opens that modal.
- **stubPages**: placeholder pages generated so nav links don't 404. Remove an entry once a real page exists.

### Images
Image paths in `site.json` start with `/assets/…` and point into `src/assets/`. The build processes every `<img>` automatically ([Eleventy Image](https://www.11ty.dev/docs/plugins/image/)): it makes AVIF, WebP and JPEG versions at 400–2400px wide (never larger than the original) into `dist/assets/img/`, and writes a `<picture>` with `srcset`, so each device downloads a suitably sized file. The `sizes` hints live in the templates (`card.njk`, `index.njk`).

Upload large originals and let the build resize them. Aim for at least: hero slides 2400px wide (16:9), horizontal cards 1800px, vertical cards 1200px. The first build after adding images takes a few seconds per image; later builds reuse the results. In `npm run dev`, images are processed the first time they're requested.

### Logo
`logo.svg` is inlined into the header and menu. Use `fill="currentColor"` (or `stroke="currentColor"`) in the SVG so it turns white over the hero and dark once the header goes solid. A PNG also works (set `site.logo`), but then it won't change color.

### Fonts
The defaults are from **News Cycle** (Google Fonts, open licence), which is in the News Gothic style. To use the client's licensed fonts:
1. Put the `.woff2` files in `src/assets/fonts/`.
2. In `src/css/fonts.css`, remove the Google Fonts `@import` and uncomment and rename the `@font-face` blocks.
3. Set `--font-body`, `--font-label` and `--font-label-weight` in `src/css/tokens.css`. The type scale (sizes and line heights per breakpoint) sits next to them.

Don't use another site's licensed font files. Webfont licences are tied to the purchaser.

## Behavior (src/js/main.js)
- **Header:** on the desktop homepage it starts on the hero's bottom edge and rises gradually as you scroll, landing at the top exactly as the hero leaves. Its text and logo blend from white to ink along the way, and the background fills in once the hero is past. On smaller screens it's fixed at the top and turns solid after the hero. On inner pages it slides up out of view once you've scrolled down a little and glides back when you scroll up (timing and easing: `--header-hide` / `--header-show` in `src/css/tokens.css`).
- **Hero slideshow:** the first slide fades in once loaded, then each slide crossfades to the next after `slideSeconds`. The incoming image fades in on top of the outgoing one, so the hero never washes out mid-fade. A slide is only shown once its image has loaded, and the slideshow pauses while the hero is off-screen or the tab is hidden. While on screen, each slide drifts slowly: about a 6% zoom or a 1.2% pan, at an even speed, from the moment it starts fading in until it's fully covered by the next, so it never stops or jumps. The moves are the `hero-*` keyframes in `src/css/components/home.css`. Like parallax, the drift runs even with Reduce Motion on. Without JavaScript the first slide shows on its own, without motion.
- **Menu:** the "…" button slides in a panel from the right. Escape, the backdrop or the × closes it.
- **Dialogs:** any element with `data-dialog-open="newsletter|inquiry"` opens that dialog. Required fields are checked before the success message shows.
- **Page transitions:** internal links fade the page out and show a thin loading bar at the top.
- **Image fade-in:** every photo starts hidden over its grey placeholder and fades in over 1.2s once it has loaded and scrolled into view.
- **Parallax:** cards marked `data-parallax` drift up to 4rem (8rem for vertical cards in mixed pairs). They sit lower as they enter and rise slightly faster than the page as they leave. The amount comes from the container's top edge relative to the viewport.
- **Reduce Motion:** parallax, the image fade and the inner-page header slide always run (client decision). Page transitions and other CSS transitions are still switched off for visitors with Reduce Motion on. To make parallax respect it too, restore the `reducedMotion.matches` check in `initParallax()` in `src/js/main.js`.

## Not done yet
- Built: homepage, Work, and the Atmosfar, Kype Pro and Endurance 3 product pages. The other pages are stubs.
- The newsletter and inquiry forms only show a success message. Look for the `TODO`s in `src/_includes/partials/dialogs.njk` and `src/js/main.js` to wire them to a real endpoint.
- Search submits to the `/search/` stub.
