import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { injectSeoHead, resolveSeoMetadata, safeJsonLdStringify } from './seoHtml.ts';
import {
  CORE_SEO_PAGES,
  DEFAULT_OG_IMAGE,
  MARKETING_PAGE_LIST,
  SITE_ORIGIN,
} from '../utils/seoPages.ts';

const INDEX_HTML = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');

test('resolveSeoMetadata resolves marketing pages and aliases to canonical URL with FAQPage schema', () => {
  const dogSeo = resolveSeoMetadata('/dogs');
  assert.equal(dogSeo.canonicalUrl, 'https://pawpeel.com/custom-dog-stickers');
  assert.equal(dogSeo.noindex, false);
  assert.match(dogSeo.title, /Custom Dog Stickers/i);
  const graph = (dogSeo.jsonLd as { '@graph': Array<{ '@type': string }> })['@graph'];
  assert.ok(graph.some((node) => node['@type'] === 'FAQPage'));
  assert.ok(graph.some((node) => node['@type'] === 'Product'));
  assert.ok(graph.some((node) => node['@type'] === 'BreadcrumbList'));
});

test('injectSeoHead injects route-specific title, canonical, og:url, and FAQ JSON-LD into index.html', () => {
  const html = injectSeoHead(INDEX_HTML, '/tactical');
  assert.match(html, /<title>Tactical Dog &amp; Cat Stickers/i);
  assert.match(html, /<link rel="canonical" href="https:\/\/pawpeel\.com\/tactical" \/>/);
  assert.match(html, /<meta property="og:url" content="https:\/\/pawpeel\.com\/tactical" \/>/);
  assert.match(html, /<meta name="robots" content="index, follow" \/>/);
  assert.match(html, /"@type":"FAQPage"/);
});

test('injectSeoHead marks /admin and /checkout as noindex, nofollow and omits Product JSON-LD', () => {
  for (const privatePath of ['/admin', '/checkout']) {
    const html = injectSeoHead(INDEX_HTML, privatePath);
    assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
    assert.doesNotMatch(html, /application\/ld\+json/);
  }
});

test('safeJsonLdStringify escapes HTML closing script tags to prevent XSS', () => {
  const serialized = safeJsonLdStringify({ name: '</script><script>alert(1)</script>' });
  assert.doesNotMatch(serialized, /<\/script>/i);
  assert.match(serialized, /\\u003c\/script\\u003e/);
});

test('home and fallback SEO routes use the showcase OG image and every configured OG asset exists in public/', () => {
  const homeSeo = resolveSeoMetadata('/');
  assert.equal(homeSeo.ogImage, DEFAULT_OG_IMAGE);
  assert.equal(homeSeo.ogImage, 'https://pawpeel.com/images/og-pawpeel-showcase.jpg');

  const html = injectSeoHead(INDEX_HTML, '/');
  assert.match(html, /<meta property="og:image" content="https:\/\/pawpeel\.com\/images\/og-pawpeel-showcase\.jpg" \/>/);
  const twitterImages = html.match(/<meta\s+name="twitter:image"/gi) || [];
  assert.equal(twitterImages.length, 1);

  const allImages = new Set<string>([
    DEFAULT_OG_IMAGE,
    ...MARKETING_PAGE_LIST.map((p) => p.ogImage),
    ...Object.values(CORE_SEO_PAGES)
      .map((p) => p.ogImage)
      .filter((v): v is string => Boolean(v)),
  ]);
  for (const imgUrl of allImages) {
    assert.ok(imgUrl.startsWith(`${SITE_ORIGIN}/`));
    const relPath = imgUrl.slice(SITE_ORIGIN.length + 1);
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), 'public', relPath)),
      true,
      `Missing public asset for OG image: ${relPath}`
    );
  }
});

test('injectSeoHead injects facebook-domain-verification meta tag only when META_DOMAIN_VERIFICATION is set', () => {
  const prev = process.env.META_DOMAIN_VERIFICATION;
  try {
    delete process.env.META_DOMAIN_VERIFICATION;
    const withoutTag = injectSeoHead(INDEX_HTML, '/');
    assert.doesNotMatch(withoutTag, /facebook-domain-verification/);

    process.env.META_DOMAIN_VERIFICATION = 'abc123verifytoken789';
    const withTag = injectSeoHead(INDEX_HTML, '/');
    assert.match(
      withTag,
      /<meta name="facebook-domain-verification" content="abc123verifytoken789" \/>/
    );
  } finally {
    if (prev === undefined) delete process.env.META_DOMAIN_VERIFICATION;
    else process.env.META_DOMAIN_VERIFICATION = prev;
  }
});
