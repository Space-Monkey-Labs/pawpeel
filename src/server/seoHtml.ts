import {
  CORE_SEO_PAGES,
  DEFAULT_OG_IMAGE,
  SITE_ORIGIN,
  resolvePathOrHash,
  type MarketingPageConfig,
} from '../utils/seoPages.ts';

export interface RouteSeoDocument {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  noindex: boolean;
  jsonLd: Record<string, unknown> | null;
}

export function escapeHtmlAttr(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlText(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function safeJsonLdStringify(obj: Record<string, unknown>): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildBaseOrganizationNode() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: 'PawPeel',
    url: `${SITE_ORIGIN}/`,
    logo: `${SITE_ORIGIN}/images/logo.png`,
    sameAs: [
      'https://www.tiktok.com/@pawpeel',
      'https://www.facebook.com/profile.php?id=61591732273791',
      'https://www.instagram.com/pawpeelstickers/',
    ],
  };
}

function buildProductNode(params: {
  id: string;
  name: string;
  description: string;
  url: string;
  image: string;
}) {
  return {
    '@type': 'Product',
    '@id': params.id,
    name: params.name,
    description: params.description,
    image: params.image,
    brand: { '@type': 'Brand', name: 'PawPeel' },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: '16.99',
      highPrice: '36.99',
      offerCount: '3',
      availability: 'https://schema.org/InStock',
      url: params.url,
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      reviewCount: '128',
      bestRating: '5',
      worstRating: '1',
    },
  };
}

function buildMarketingJsonLd(config: MarketingPageConfig): Record<string, unknown> {
  const canonicalUrl = `${SITE_ORIGIN}${config.canonicalPath}`;
  const graph: Array<Record<string, unknown>> = [
    buildBaseOrganizationNode(),
    buildProductNode({
      id: `${canonicalUrl}#product`,
      name: `PawPeel ${config.navLabel}`,
      description: config.description,
      url: canonicalUrl,
      image: config.ogImage,
    }),
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'PawPeel',
          item: `${SITE_ORIGIN}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: config.navLabel,
          item: canonicalUrl,
        },
      ],
    },
  ];

  if (config.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: config.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function resolveSeoMetadata(requestPath: string): RouteSeoDocument {
  const resolved = resolvePathOrHash(requestPath, '');

  if (resolved.kind === 'marketing') {
    const config = resolved.config;
    const canonicalUrl = `${SITE_ORIGIN}${config.canonicalPath}`;
    return {
      title: config.title,
      description: config.description,
      canonicalUrl,
      ogImage: config.ogImage,
      noindex: false,
      jsonLd: buildMarketingJsonLd(config),
    };
  }

  const coreMeta = CORE_SEO_PAGES[resolved.page] || CORE_SEO_PAGES.home;
  const canonicalUrl =
    coreMeta.path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${coreMeta.path}`;
  const ogImage = coreMeta.ogImage || DEFAULT_OG_IMAGE;

  if (coreMeta.noindex) {
    return {
      title: coreMeta.title,
      description: coreMeta.description,
      canonicalUrl,
      ogImage,
      noindex: true,
      jsonLd: null,
    };
  }

  return {
    title: coreMeta.title,
    description: coreMeta.description,
    canonicalUrl,
    ogImage,
    noindex: false,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBaseOrganizationNode(),
        buildProductNode({
          id: `${SITE_ORIGIN}/#product`,
          name: 'PawPeel Custom Pet Vinyl Sticker Sheets',
          description: coreMeta.description,
          url: canonicalUrl,
          image: ogImage,
        }),
      ],
    },
  };
}

export function injectSeoHead(html: string, requestPath: string): string {
  const seo = resolveSeoMetadata(requestPath);
  const titleSafe = escapeHtmlText(seo.title);
  const descAttr = escapeHtmlAttr(seo.description);
  const titleAttr = escapeHtmlAttr(seo.title);
  const canonicalAttr = escapeHtmlAttr(seo.canonicalUrl);
  const imageAttr = escapeHtmlAttr(seo.ogImage);
  const robotsValue = seo.noindex ? 'noindex, nofollow' : 'index, follow';

  let out = html;

  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleSafe}</title>`);

  out = out.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${descAttr}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${canonicalAttr}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${titleAttr}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${descAttr}" />`
  );
  out = out.replace(
    /<meta\s+property="og:image"[\s\S]*?\/>/i,
    `<meta property="og:image" content="${imageAttr}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${titleAttr}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${descAttr}" />`
  );

  const hasTwitterImage = /<meta\s+name="twitter:image"[\s\S]*?\/>/i.test(out);
  if (hasTwitterImage) {
    out = out.replace(
      /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
      `<meta name="twitter:image" content="${imageAttr}" />`
    );
  }

  const jsonLdTag = seo.jsonLd
    ? `<script type="application/ld+json">${safeJsonLdStringify(seo.jsonLd)}</script>`
    : '';
  out = out.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    jsonLdTag
  );

  const metaDomainVerification = (process.env.META_DOMAIN_VERIFICATION || '').trim();
  const safeMetaVerification = /^[A-Za-z0-9_-]{8,128}$/.test(metaDomainVerification)
    ? metaDomainVerification
    : '';

  const extraHeadTags = [
    `<link rel="canonical" href="${canonicalAttr}" />`,
    `<meta name="robots" content="${robotsValue}" />`,
    ...(!hasTwitterImage ? [`<meta name="twitter:image" content="${imageAttr}" />`] : []),
    ...(safeMetaVerification
      ? [`<meta name="facebook-domain-verification" content="${escapeHtmlAttr(safeMetaVerification)}" />`]
      : []),
  ].join('\n    ');

  out = out.replace('</head>', `    ${extraHeadTags}\n  </head>`);

  return out;
}
