import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { injectSeoHead, resolveSeoMetadata, safeJsonLdStringify } from './seoHtml.ts';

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
