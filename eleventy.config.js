// Eleventy config. Site source lives in src/, editable content in content/site.json,
// output goes to dist/. Run `npm run dev` (serve + live reload) or `npm run build`.

import { readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import Image, { eleventyImageTransformPlugin } from '@11ty/eleventy-img';

const CONTENT_FILE = 'content/site.json';

// Read content/site.json and add a few derived fields the templates use.
// Re-read on every build so edits show up with live reload.
function loadContent() {
  const content = JSON.parse(readFileSync(CONTENT_FILE, 'utf8'));

  // Inline the logo SVG so it inherits the header's color (currentColor).
  // The live address, for share links and the sitemap. Falls back to the address Netlify
  // sets while building (URL), so previews there work before a domain is chosen.
  content.site.url = (content.site.url || process.env.URL || '').replace(/\/$/, '');
  if (!content.site.url) console.warn('[site.url] Not set in content/site.json: share links and the sitemap will have relative addresses.');

  const logoFile = join('src', content.site.logo);
  content.site.logoSvg = logoFile.endsWith('.svg') && existsSync(logoFile)
    ? readFileSync(logoFile, 'utf8').replace(/<\?xml[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '').trim()
    : '';

  // Paired cards: overlap proportions come from the two card shapes (x = horizontal, y = vertical).
  // Single cards: every other one gets the parallax drift.
  const axis = (card) => (card.orientation === 'vertical' ? 'y' : 'x');
  let singles = 0;
  for (const mod of content.modules || []) {
    if (mod.type === 'double') mod.shape = mod.cards.map(axis).join('');
    if (mod.type === 'single') mod.parallax = singles++ % 2 === 0;
  }
  // Work: one grid page per brand. The first brand (Craft) is /work/ itself and keeps the
  // "Work" title; the others are titled after the brand. The subnav lists every brand.
  // In each grid, a vertical card's image sits on the inner side of its space (toward the
  // middle of the page). Which column a card lands in depends on the cards before it, so
  // this replays the grid's dense placement: two half-width columns, cards 4 (vertical)
  // or 3 (horizontal) rows tall, each placed in the first free spot, row by row, left first.
  const brands = content.work?.brands || [];
  brands.forEach((brand, i) => {
    brand.pageTitle = i === 0 ? content.work.title : brand.label;
    const taken = [[], []]; // taken[column][row]
    const fits = (col, row, rows) => [...Array(rows).keys()].every((r) => !taken[col][row + r]);
    for (const project of brand.projects) {
      const rows = project.orientation === 'vertical' ? 4 : 3;
      let row = 0;
      let col;
      while ((col = [0, 1].find((c) => fits(c, row, rows))) === undefined) row++;
      for (let r = 0; r < rows; r++) taken[col][row + r] = true;
      if (project.orientation === 'vertical') project.align = col === 0 ? 'right' : 'left';
    }
  });
  if (content.work) content.work.subnav = brands.map(({ label, href }) => ({ label, href }));
  // Leadership: a profile page for each person with a bio.
  if (content.leadership) content.leadership.profiles = content.leadership.people.filter((p) => p.bio?.length);
  return content;
}

// Stylesheets: src/css/main.css and the files it @imports are joined into one file,
// /css/main.css, so the browser gets every style in a single request instead of a
// chain of them. Comments and blank lines are dropped. @imports of other sites (the
// Google Fonts stylesheet in fonts.css) come out as `external`, and the layout links
// them from <head> (with a preconnect), so they load alongside main.css rather than after it.
function bundleCss(file = 'src/css/main.css', external = []) {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@import\s+url\(\s*["']?([^"')]+)["']?\s*\)\s*;/g, (_, href) => {
      if (/^(https?:)?\/\//.test(href)) { external.push(href); return ''; }
      return bundleCss(join(dirname(file), href), external).css;
    });
  return { css: css.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim()).join('\n'), external };
}

// `npm run build` starts from a clean dist/, so pages and files that were removed don't
// linger. Processed images are the exception: re-making them all takes most of a minute,
// so they're kept, and any the new build doesn't use are deleted afterwards.
// `npm run dev` leaves dist/ alone (it writes changes in place).
const IMG_DIR = 'assets/img';
function cleanOutput({ dir, runMode }) {
  if (runMode !== 'build' || !existsSync(dir.output)) return;
  for (const name of readdirSync(dir.output)) {
    if (name === 'assets') {
      for (const sub of readdirSync(join(dir.output, name))) {
        if (`${name}/${sub}` !== IMG_DIR) rmSync(join(dir.output, name, sub), { recursive: true, force: true });
      }
    } else {
      rmSync(join(dir.output, name), { recursive: true, force: true });
    }
  }
}
function pruneImages({ dir, results, runMode }) {
  const imgDir = join(dir.output, IMG_DIR);
  if (runMode !== 'build' || !existsSync(imgDir)) return;
  const used = new Set();
  for (const { content } of results) {
    for (const [, file] of String(content).matchAll(/\/assets\/img\/([^\s"',)]+)/g)) used.add(file);
  }
  const unused = readdirSync(imgDir).filter((file) => !used.has(file));
  unused.forEach((file) => rmSync(join(imgDir, file)));
  if (unused.length) console.log(`[clean] Removed ${unused.length} unused processed images`);
}

// After each build, check that every internal link and file reference in the output
// resolves: pages, CSS/JS, images, video, posters, and #anchors on the same page.
// `npm run build` fails on a broken one; `npm run dev` only warns. Processed images
// (/assets/img/) are skipped in dev, where they're made on request rather than written.
function checkLinks({ dir, results, runMode }) {
  const ATTR = /\s(href|src|poster|srcset)="([^"]*)"/g;
  const broken = [];
  for (const { url, outputPath, content } of results) {
    if (!outputPath?.endsWith('.html')) continue;
    const ids = new Set([...content.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, attr, value] of content.matchAll(ATTR)) {
      const refs = attr === 'srcset' ? value.split(',').map((s) => s.trim().split(/\s+/)[0]) : [value];
      for (const ref of refs) {
        if (!ref || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(ref)) continue; // external, mailto:, tel:, data:
        if (ref.startsWith('#')) {
          if (ref.length > 1 && !ids.has(decodeURIComponent(ref.slice(1)))) broken.push(`${url} → ${ref}`);
          continue;
        }
        const path = new URL(ref, `http://site${url}`).pathname;
        if (runMode !== 'build' && path.startsWith('/assets/img/')) continue;
        const file = join(dir.output, decodeURIComponent(path), path.endsWith('/') ? 'index.html' : '');
        if (!existsSync(file)) broken.push(`${url} → ${ref}`);
      }
    }
  }
  if (!broken.length) return;
  const message = `Broken internal links:\n  ${[...new Set(broken)].join('\n  ')}`;
  if (runMode === 'build') throw new Error(message);
  console.warn(`[link check] ${message}`);
}

export default function (eleventyConfig) {
  // Every top-level key in site.json (site, nav, hero, modules, news…) becomes a global variable.
  const keys = Object.keys(JSON.parse(readFileSync(CONTENT_FILE, 'utf8')));
  let cache = null;
  eleventyConfig.on('eleventy.before', () => { cache = null; });
  for (const key of keys) {
    eleventyConfig.addGlobalData(key, () => (cache ??= loadContent())[key]);
  }
  eleventyConfig.addGlobalData('styles', () => {
    const { css, external } = bundleCss();
    return { css, external, origins: [...new Set(external.flatMap((href) => {
      const { origin } = new URL(href.startsWith('//') ? `https:${href}` : href);
      // Google Fonts' stylesheet points at font files on a second domain.
      return origin === 'https://fonts.googleapis.com' ? [origin, 'https://fonts.gstatic.com'] : [origin];
    }))] };
  });
  eleventyConfig.addWatchTarget('src/css/');
  // Reload this config when site.json changes, so new top-level keys register without a restart.
  eleventyConfig.addWatchTarget(CONTENT_FILE, { resetConfig: true });

  // Static files copied as-is. Images in <img> tags are also processed by the transform below.
  eleventyConfig.addPassthroughCopy('src/js');
  eleventyConfig.addPassthroughCopy('src/assets/brand');
  eleventyConfig.addPassthroughCopy('src/assets/fonts');
  eleventyConfig.addPassthroughCopy('src/assets/video');

  // Responsive images: every <img> gets resized AVIF/WebP/JPEG versions and a srcset.
  // Widths larger than the source file are skipped (no upscaling).
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    widths: [400, 800, 1200, 1800, 2400, 'auto'], // 'auto' adds the source's own width, so files between steps aren't capped at the step below
    formats: ['avif', 'webp', 'jpeg'],
    urlPath: '/assets/img/',
    outputDir: 'dist/assets/img/',
    htmlOptions: {
      imgAttributes: { loading: 'lazy', decoding: 'async' },
    },
  });

  // Link previews (Open Graph): a 1200px-wide JPEG of the page's share image, which
  // messaging apps and social sites accept everywhere (unlike WebP/AVIF).
  eleventyConfig.addShortcode('shareImage', async (src, alt, siteUrl) => {
    const { jpeg: [img] } = await Image(join('src', src), {
      widths: [1200], formats: ['jpeg'], urlPath: '/assets/img/', outputDir: 'dist/assets/img/',
    });
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return [
      `<meta property="og:image" content="${esc(siteUrl + img.url)}">`,
      `<meta property="og:image:width" content="${img.width}">`,
      `<meta property="og:image:height" content="${img.height}">`,
      alt ? `<meta property="og:image:alt" content="${esc(alt)}">` : '',
    ].filter(Boolean).join('\n  ');
  });
  // width/height attributes for a video, read from its poster, so the page keeps its
  // space before the video loads.
  eleventyConfig.addShortcode('videoSize', async (poster) => {
    const { jpeg: [img] } = await Image(join('src', poster), { widths: [null], formats: ['jpeg'], dryRun: true });
    return `width="${img.width}" height="${img.height}"`;
  });
  // Page descriptions for search results and link previews: plain text, at most ~160
  // characters, cut at a word with an ellipsis.
  eleventyConfig.addFilter('excerpt', (text, max = 160) => {
    const plain = String(text ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    if (plain.length <= max) return plain;
    return plain.slice(0, plain.lastIndexOf(' ', max - 1)).replace(/[,;:.\s]+$/, '') + '…';
  });

  eleventyConfig.on('eleventy.before', cleanOutput);
  eleventyConfig.on('eleventy.after', pruneImages);
  eleventyConfig.on('eleventy.after', checkLinks);

  return {
    dir: { input: 'src', includes: '_includes', output: 'dist' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  };
}
