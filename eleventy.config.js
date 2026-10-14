// Eleventy config. Site source lives in src/, editable content in content/site.json,
// output goes to dist/. Run `npm run dev` (serve + live reload) or `npm run build`.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { eleventyImageTransformPlugin } from '@11ty/eleventy-img';

const CONTENT_FILE = 'content/site.json';

// Read content/site.json and add a few derived fields the templates use.
// Re-read on every build so edits show up with live reload.
function loadContent() {
  const content = JSON.parse(readFileSync(CONTENT_FILE, 'utf8'));

  // Inline the logo SVG so it inherits the header's color (currentColor).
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
  // In each grid, vertical cards alternate their image between the right and left
  // of their space, which (with the mixed card heights) gives the staggered layout.
  const brands = content.work?.brands || [];
  brands.forEach((brand, i) => {
    brand.pageTitle = i === 0 ? content.work.title : brand.label;
    let verticals = 0;
    for (const project of brand.projects) {
      if (project.orientation === 'vertical') project.align = verticals++ % 2 === 0 ? 'right' : 'left';
    }
  });
  if (content.work) content.work.subnav = brands.map(({ label, href }) => ({ label, href }));
  return content;
}

export default function (eleventyConfig) {
  // Every top-level key in site.json (site, nav, hero, modules, news…) becomes a global variable.
  const keys = Object.keys(JSON.parse(readFileSync(CONTENT_FILE, 'utf8')));
  let cache = null;
  eleventyConfig.on('eleventy.before', () => { cache = null; });
  for (const key of keys) {
    eleventyConfig.addGlobalData(key, () => (cache ??= loadContent())[key]);
  }
  // Reload this config when site.json changes, so new top-level keys register without a restart.
  eleventyConfig.addWatchTarget(CONTENT_FILE, { resetConfig: true });

  // Static files copied as-is. Images in <img> tags are also processed by the transform below.
  eleventyConfig.addPassthroughCopy('src/css');
  eleventyConfig.addPassthroughCopy('src/js');
  eleventyConfig.addPassthroughCopy('src/assets/brand');
  eleventyConfig.addPassthroughCopy('src/assets/fonts');
  eleventyConfig.addPassthroughCopy('src/assets/video');

  // Responsive images: every <img> gets resized AVIF/WebP/JPEG versions and a srcset.
  // Widths larger than the source file are skipped (no upscaling).
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    widths: [400, 800, 1200, 1800, 2400],
    formats: ['avif', 'webp', 'jpeg'],
    urlPath: '/assets/img/',
    outputDir: 'dist/assets/img/',
    htmlOptions: {
      imgAttributes: { loading: 'lazy', decoding: 'async' },
    },
  });

  return {
    dir: { input: 'src', includes: '_includes', output: 'dist' },
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  };
}
