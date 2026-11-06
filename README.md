# Studio site

The De Olmsted website (High End Shoe Design). All markup, CSS and JS are original. Images, video and copy are the client's, from the Phase 1 and V2 design documents. The logo, the fonts, the search-engine description and three leadership photos are still placeholders.

Built with [Eleventy](https://www.11ty.dev/) 3 and Nunjucks templates. No front-end framework and no JavaScript added to pages beyond `src/js/main.js`. Needs Node 18 or newer.

```bash
npm install     # first time only
npm run dev     # serve at http://localhost:5173 with live reload
npm run build   # build the site into dist/
```

`npm run build` also checks every internal link, image, video and `#anchor` in the output, and fails if one doesn't resolve (`npm run dev` only warns). Each `npm run build` starts from a clean `dist/`, so removed pages and files don't linger. It keeps the processed images, because re-making them takes most of a minute, and deletes any the site no longer uses.

`dist/` is the deployable site. Upload it to any static host (Netlify, Cloudflare Pages, Vercel, a plain web server). Links are root-relative (`/work/`, `/assets/…`), so preview it through `npm run dev` or a web server rather than opening the file directly.

## Project structure

```
content/site.json        all text, links, image paths (each top-level key is a template variable)
eleventy.config.js       build config: loads content, copies files, processes images, checks links
src/
  index.njk              homepage
  work.njk               one Work grid page per brand (/work/, /work/alma-mater/, /work/spartan/)
  product.njk            one page per entry in products, at /work/<slug>/
  disciplines.njk        Disciplines page
  leadership.njk         Leadership index
  profile.njk            one page per person with a bio, at /leadership/<slug>/
  404.njk                "Page not found" page (/404.html)
  sitemap.njk, robots.njk  /sitemap.xml and /robots.txt for search engines
  styles.njk             writes /css/main.css: src/css/main.css with its @imports joined into one file
  stub.njk               generates the placeholder pages listed in stubPages
  _includes/
    layouts/base.njk     <head>, menu, footer, dialogs
    partials/            header, nav, work subnav, dialogs, stub body, card (macro), link (macro)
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
| Colors / spacing             | `src/css/tokens.css` (dark theme colors in its `[data-theme="dark"]` block) |
| Markup                       | `src/*.njk`, `src/_includes/` (Nunjucks)       |
| Build settings               | `eleventy.config.js`                           |
| Behavior                     | `src/js/main.js`                               |

### Content (`content/site.json`)
- **site**: `name`, `title`, the logo and favicons, and what search engines and link previews show:
  - `url` is the live address (e.g. `https://deolmsted.com`, no trailing slash). Search engines and link previews need full addresses, so set this before launch. Until then the build warns, and on Netlify it uses the address Netlify builds for.
  - `description` is the summary search engines show for pages that don't have their own. Product pages use the first paragraph of their description, profiles the first paragraph of the bio, and Disciplines its first section, each cut to about 160 characters.
  - `shareImage` / `shareAlt` is the picture shown when a link to the homepage (or the 404 page) is shared in Messages, Slack, LinkedIn and the like. Other pages use their own hero or first image, resized to a 1200px-wide JPEG by the build.
  The build also writes `/sitemap.xml` (every page but the 404 page) and `/robots.txt`.
- **hero**: `slides` is a list of `{ "image", "alt", "motion" }` entries that crossfade in order. `motion` is optional: `zoom-in`, `zoom-out`, `pan-left`, `pan-right` or `none` (without it, slides cycle through those four) (add, remove or reorder freely; one slide means no slideshow). `slideSeconds` is how long each slide stays up; the fade length is `--hero-fade` in `src/css/tokens.css`. Set `video` to a path like `/assets/video/hero.mp4` to play a full-screen, muted, looping video instead of the slides. `poster` is the still image shown while the video loads (falls back to the first slide).
- **nav.primary**: links shown inline in the desktop header and in the menu panel (with optional `children`). **nav.additional**: the small links under the main links in the menu.
- **statement**: the line under the hero: `lead` in Menlo over `word` in large bold Futura. Every capital O in `word` turns blue, like the logo.
- **modules**: the rows of project cards, rendered in order (reorder, add or remove freely). Each row has `cards`: one card, or two that overlap. A card is `{ "href", "image", "alt", "x", "w" }` plus optional `"y"`, `"caption"` with `"logo"` (brand mark shown before it), `"captionAlign": "right"` and `"label"` (small capitals, top-right). `x`, `w` and `y` are pixels on the 1440px-wide mock: the card's left edge, its width, and (for the second card of a pair) how far down it starts. They scale with the screen. The second card of a pair sits on top and drifts slightly on scroll. On phones every card is full width, stacked.
- **closing**: `{ "video", "poster" }` for the looping video at the bottom of the home page, with the logo and the footer links over it. It replaces the footer on the home page.
- **work**: the Work pages. `brands` is a list of `{ "label", "href", "logo", "projects" }`, one grid page each at its `href`. The first brand (Craft) is `/work/` itself and keeps the page title in `title`; the others are titled after their `label`. The bar under the header shows every brand's `logo`; the current one is full white and the others are dimmed. `projects` is a list of `{ "caption", "href", "image", "alt" }` tiles in two columns, each with a small blue caption ("Product _ Year"). By default the tiles are 4:5 and fill the columns in reading order. With `"staggered": true` on the brand (Craft), each tile keeps its own shape and goes in the column given by its `"column": 1 | 2`; an optional `"ratio"` such as `"10 / 11"` crops it. A tile can be a looping video instead, with `"video"` and `"poster"` in place of `"image"` (give it a `"ratio"`, e.g. `"9 / 16"`). Each tile fades in and rises as it scrolls into view. A brand with no projects shows a "coming soon" message.
- **products**: one page per product at `/work/<slug>/`. `title` is the browser tab title and `name` the product name. `brand` is `{ "name", "logo" }`: the logo and name sit together as a small badge, centred at the bottom of the full-screen `hero` image (`{ "image", "alt" }`), and the logo appears again, larger, above the description. `headline` is the bold line above the description, and `description` is a list of paragraphs. The header floats over the hero in white and turns solid once you scroll past. `blocks` is the scroll sequence, top to bottom:
  - `{"type": "description"}`: where the description text goes.
  - `{"type": "image", "size", "image", "alt"}`: one image at its own shape. `size` is `narrow` (about 49rem, centered; add `"align": "left"` or `"right"` to push it to one side of the column), `wide` (the full 122rem column) or `full` (edge to edge).
  - `{"type": "pair", "images": [{ "image", "alt" }, { "image", "alt" }]}`: two 4:5 images side by side (stacked on phones).
  - `{"type": "video", "video", "poster", "size"}`: a muted, looping video, edge to edge by default; `"size": "wide"` keeps it to the 122rem column (better for low-resolution clips).
  An image block's `alt` describes the photo; a video gets `"poster"`, a still shown while it loads (every video needs one).
- **disciplines**: the Disciplines page (`/disciplines/`). `hero` is `{ "image", "alt" }`: a full-screen photo with the page title over it, set like the logo (the blue D from the mark, then the rest of the title). `sections` is a list of `{ "title", "image", "alt", "side": "left" | "right", "text": [paragraphs] }`, shown in order. `side` is where the photo sits. On desktop the page plays as a slider: scrolling moves from the hero to each section in turn, the dots on the right jump to a section, and each section's link is `/disciplines/#<title in lowercase, hyphenated>`. On tablets and phones the sections simply stack.
- **leadership**: the Leadership page (`/leadership/`). `people` is a list, shown in order, of `{ "name", "slug", "role", "image", "hero", "alt" }`: `image` is the portrait on the index, `hero` the landscape photo across the top of the profile (`alt` describes both). Leave out `image` to show a grey portrait-shaped space. A person with a `bio` (a list of paragraphs) gets a profile page at `/leadership/<slug>/`. Every card links there, so give everyone a bio (the link check fails the build if one is missing). On the profile, `profileRole` replaces `role` under the name if set, and `focus` picks which part of the photo stays in view when it's cropped to the screen (a CSS `object-position` such as `"50% 15%"`, across then down; the default is the center). Without a `hero` the profile has a plain dark hero.
- **dialogs.contact**: the contact form's `title`, `description`, `submit` button label, `success` message and `error` message (shown if sending fails).
- **footer.links / footer.legal**: each entry takes either `href` (with an optional `"external": true`) or `"dialog": "contact"`, which opens the contact form modal.
- **notFound**: the `title` and `text` of the "Page not found" page, shown for any address that doesn't exist. It also links to the homepage and the `nav.primary` pages. The build writes it to `/404.html`, which Netlify, Cloudflare Pages, Vercel and `npm run dev` serve automatically; on a plain web server, point its 404 page at it (e.g. `ErrorDocument 404 /404.html` for Apache).
- **stubPages**: placeholder pages generated so nav links don't 404, each `{ "title", "path" }`. It's empty now that every page is built; remove an entry once its real page exists.

### Images
Image paths in `site.json` start with `/assets/…` and point into `src/assets/`. The build processes every `<img>` automatically ([Eleventy Image](https://www.11ty.dev/docs/plugins/image/)): it makes AVIF, WebP and JPEG versions at 400–2400px wide (never larger than the original) into `dist/assets/img/`, and writes a `<picture>` with `srcset`, so each device downloads a suitably sized file. The `sizes` hints live in the templates (`card.njk`, `index.njk`).

Upload large originals and let the build resize them. Aim for at least: hero slides 2400px wide (16:9), horizontal cards 1800px, vertical cards 1200px. The first build after adding images takes a few seconds per image; later builds reuse the results. In `npm run dev`, images are processed the first time they're requested.

### Logo
`logo.svg` is inlined into the header and menu. Use `fill="currentColor"` (or `stroke="currentColor"`) in the SVG so it turns white over the hero and dark once the header goes solid. A PNG also works (set `site.logo`), but then it won't change color.

### Fonts
The defaults are from **News Cycle** (Google Fonts, open licence), which is in the News Gothic style. To use the client's licensed fonts:
1. Put the `.woff2` files in `src/assets/fonts/`.
2. In `src/css/fonts.css`, remove the Google Fonts `@import` and uncomment and rename the `@font-face` blocks.
3. Set `--font-body`, `--font-label` and `--font-label-weight` in `src/css/tokens.css`.

The build joins all of `src/css/` into one `/css/main.css`. A web-font stylesheet `@import`ed from another site (like Google Fonts) is linked from the page's `<head>` instead, with a head start on connecting to that site, so it loads alongside the site's CSS rather than after it. The type scale (sizes and line heights per breakpoint) sits next to them.

Don't use another site's licensed font files. Webfont licences are tied to the purchaser.

## Behavior (src/js/main.js)
- **Header:** on the desktop homepage it starts on the hero's bottom edge and rises gradually as you scroll, landing at the top exactly as the hero leaves. Its text and logo blend from white to ink along the way, and the background fills in once the hero is past. On smaller screens it's fixed at the top and turns solid after the hero. On inner pages it slides up out of view once you've scrolled down a little and glides back when you scroll up (timing and easing: `--header-hide` / `--header-show` in `src/css/tokens.css`).
- **Hero slideshow:** the first slide fades in once loaded, then each slide crossfades to the next after `slideSeconds`. The incoming image fades in on top of the outgoing one, so the hero never washes out mid-fade. A slide is only shown once its image has loaded, and the slideshow pauses while the hero is off-screen or the tab is hidden. While on screen, each slide drifts slowly: about a 6% zoom or a 1.2% pan, at an even speed, from the moment it starts fading in until it's fully covered by the next, so it never stops or jumps. The moves are the `hero-*` keyframes in `src/css/components/home.css`. Like parallax, the drift runs even with Reduce Motion on. Without JavaScript the first slide shows on its own, without motion.
- **Menu:** the "…" button slides in a panel from the right. Escape, the backdrop or the × closes it.
- **Dialogs:** any element with `data-dialog-open="contact"` opens the contact form. Required fields are checked, then the form is sent to Netlify Forms and the success message shows. If sending fails, an error line appears under the button and what was typed is kept.
- **Page transitions:** internal links fade the page out and show a thin loading bar at the top.
- **Disciplines slider (desktop):** the page is pinned while you scroll through it, and each half-screen of scrolling moves to the next section: the new photo rises into its half of the screen as the old one leaves upward, and the text fades in after it. Each change holds the page still for a moment (0.6s from the hero, 1.3s between sections), so a hard scroll can't skip past sections, then settles on that section. The dots and the hero's arrow jump straight to a section.
- **Profile hero:** the photo stays still while the name and the hero's edge scroll up over it.
- **Hover underlines:** header and menu links and leadership names draw a thin line in from the left on hover and retract it to the right.
- **Product videos:** each loads as it comes within a screen of view, plays while on screen and pauses when it leaves, so a page with several videos opens as fast as one without. The homepage hero video plays straight away.
- **Image fade-in:** every photo starts hidden over its grey placeholder and fades in over 1.2s once it has loaded and scrolled into view.
- **Parallax:** cards marked `data-parallax` drift up to 4rem (8rem for vertical cards in mixed pairs). They sit lower as they enter and rise slightly faster than the page as they leave. The amount comes from the container's top edge relative to the viewport.
- **Reduce Motion:** parallax, the image fade, the scroll reveals, the hero drift, the inner-page header slide, the Disciplines slider and the hover underlines always run (client decision; the exemptions are at the end of `src/css/base.css`). Page transitions and other CSS transitions are still switched off for visitors with Reduce Motion on. To make parallax respect it too, restore the `reducedMotion.matches` check in `initParallax()` in `src/js/main.js`.

## Contact form (Netlify Forms)
The contact form (`src/_includes/partials/dialogs.njk`) is handled by [Netlify Forms](https://docs.netlify.com/manage/forms/setup/). Netlify finds it in the deployed HTML by its `data-netlify="true"` attribute and its `name="contact"`, so there's no server code. `src/js/main.js` posts it to `/` in the background. A hidden `bot-field` catches spam bots, and Netlify's spam filter screens the rest.

- **Turn on form detection once:** in the Netlify dashboard, go to Forms and choose Enable form detection, then redeploy. Without it, sending fails and the form shows its error line.
- **Submissions** appear under Forms → contact in the dashboard. To get them by email, add a notification under Project configuration → Notifications → Emails and webhooks → Form submission notifications.
- **Locally,** `npm run dev` answers the post with the page itself, so the form shows its success message but nothing is sent. Test real submissions on the Netlify site.
- To rename the form, change both `name="contact"` and the hidden `form-name` input, then redeploy.

## Drupal port
Instructions and a ready-to-run kit for rebuilding the site in Drupal 11 are in `_local/drupal-port/`, which stays out of the repo (start with `_local/drupal-port/drupal-port-spec.md`). It describes the V1 site: it doesn't yet cover the Disciplines, Leadership or profile pages, and its import script still reads the old single-page `work.projects` rather than `work.brands`.

## Not done yet
- Every page in the V2 design document is built. Open questions for the client (photo crops, a few labels, homepage image shapes) are tracked in `_local/V2-NOTES.md`, which stays out of the repo.
- Photos for Edward Barker, Nancy Lin and Jay Nalbach. Their spaces are grey until an `image` is added.
- The logo, the fonts and `site.description` are placeholders, and `site.url` is empty until the domain is known.
