// Writes the head tags, structured data, web manifest, sitemap.xml and robots.txt from site.config.json.
// Run after changing the config:  node scripts/build-seo.mjs   (then commit the result)
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const write = (file, text) => writeFileSync(new URL(file, root), text);
const config = JSON.parse(read('site.config.json'));
const abs = (path) => config.siteUrl + path;
const esc = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function structuredData() {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AutoPartsStore',
        '@id': abs('/#store'),
        name: config.name,
        alternateName: config.shortName,
        url: abs('/'),
        logo: abs('/logo.png'),
        image: [abs('/logo.png'), abs(config.shopPhoto)],
        telephone: config.telephone,
        address: { '@type': 'PostalAddress', ...config.address },
        openingHours: config.openingHours,
        sameAs: config.sameAs,
      },
      {
        '@type': 'WebSite',
        '@id': abs('/#website'),
        name: config.name,
        url: abs('/'),
        publisher: { '@id': abs('/#store') },
      },
    ],
  };
  return `<script type="application/ld+json">\n${JSON.stringify(data).replace(/</g, '\\u003c')}\n</script>`;
}

function headTags(file, page) {
  const title = esc(page.title);
  const description = esc(page.description);
  const url = page.noindex ? null : abs(page.path);
  const image = abs('/og-image.jpg');
  const meta = (attr, key, content) => `<meta ${attr}="${key}" content="${content}">`;
  const { google, bing } = config.verification;
  return [
    '<meta charset="utf-8">',
    meta('name', 'viewport', 'width=device-width, initial-scale=1, viewport-fit=cover'),
    `<title>${title}</title>`,
    meta('name', 'description', description),
    meta('name', 'robots', page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'),
    url && `<link rel="canonical" href="${url}">`,
    meta('name', 'theme-color', config.themeColor),
    meta('name', 'application-name', esc(config.name)),
    meta('name', 'apple-mobile-web-app-title', esc(config.name)),
    google && meta('name', 'google-site-verification', esc(google)),
    bing && meta('name', 'msvalidate.01', esc(bing)),
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', esc(config.name)),
    meta('property', 'og:locale', config.locale),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    url && meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', esc(config.shareImageAlt)),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    file === 'index.html' && structuredData(),
  ].filter(Boolean).join('\n');
}

const marker = /<!-- seo:start[^>]*-->[\s\S]*?<!-- seo:end -->/;

for (const [file, page] of Object.entries(config.pages)) {
  const html = read(file);
  if (!marker.test(html)) throw new Error(`${file}: seo:start / seo:end markers are missing`);
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const block = `<!-- seo:start (generated from site.config.json) -->\n${headTags(file, page)}\n<!-- seo:end -->`;
  write(file, html
    .replace(marker, () => block.replace(/\n/g, eol))
    .replace(/<html lang="[^"]*">/, `<html lang="${config.lang}">`));
  console.log(`updated ${file}`);
}

const icon = (size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' });
write('site.webmanifest', JSON.stringify({
  name: config.name,
  short_name: config.shortName,
  start_url: '/',
  display: 'browser',
  theme_color: config.themeColor,
  background_color: config.backgroundColor,
  icons: [icon(192), icon(512)],
}, null, 2) + '\n');
console.log('updated site.webmanifest');

// Only pages that search engines may index go in the sitemap.
const urls = Object.values(config.pages).filter((page) => !page.noindex).map((page) => `  <url><loc>${esc(abs(page.path))}</loc></url>`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`);
console.log('updated sitemap.xml and robots.txt');
