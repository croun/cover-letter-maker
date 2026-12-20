import { load } from 'cheerio';
import type { ExtractionMethod, ScrapedJobInput } from './jobParser';

export interface ScrapedJobPayload extends ScrapedJobInput {
  url: string;
  pageTitle: string;
  heading: string;
  siteName: string;
  metaDescription: string;
  extractionMethod: ExtractionMethod;
}

const NOISE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'svg',
  'iframe',
  'canvas',
  'template',
  'nav',
  'footer',
  'aside',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[aria-hidden="true"]',
].join(', ');

// Ordered site-specific and semantic DOM selectors inspired by multi-board scraping pipelines.
const TITLE_SELECTORS = [
  '[data-automation="job-detail-title"]',
  '.job-details-jobs-unified-top-card__job-title h1',
  'h1.jobsearch-JobInfoHeader-title',
  '[data-testid="job-title"]',
  '[itemprop="title"]',
  '.posting-headline h2',
  'h1',
];

const COMPANY_SELECTORS = [
  '[data-automation="advertiser-name"]',
  '.job-details-jobs-unified-top-card__company-name',
  '[data-company-name="true"]',
  '[data-testid="company-name"]',
  '[itemprop="hiringOrganization"] [itemprop="name"]',
  '[itemprop="hiringOrganization"]',
  '.company-name',
];

const LOCATION_SELECTORS = [
  '[data-automation="job-detail-location"]',
  '.job-details-jobs-unified-top-card__bullet',
  '[data-testid="inlineHeader-companyLocation"]',
  '[data-testid="job-location"]',
  '[itemprop="jobLocation"]',
  '.posting-categories .location',
  '.location',
];

const DESCRIPTION_SELECTORS = [
  '[data-automation="jobAdDetails"]',
  '.jobs-description__content',
  '#jobDescriptionText',
  '[itemprop="description"]',
  '[data-testid="job-description"]',
  '.job-description',
  '.posting-page .content',
  'main',
  'article',
  '[role="main"]',
];

export function htmlToPlainText(html: string): string {
  const $ = load(html);
  $('script, style, noscript, svg, iframe, canvas, template').remove();

  // Preserve readable line breaks across block-level elements and list items.
  $('br, hr').replaceWith('\n');
  $('li').each((_, el) => {
    const $el = $(el);
    $el.prepend('\n• ');
    $el.append('\n');
  });
  $('p, div, section, article, h1, h2, h3, h4, h5, h6, tr, dd, dt, blockquote').each((_, el) => {
    $(el).append('\n');
  });

  return $.text()
    .replace(/\r/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function findJobPostingObject(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') {
    return null;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPostingObject(item);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  const typeField = record['@type'];
  if (
    typeField === 'JobPosting' ||
    (Array.isArray(typeField) && typeField.includes('JobPosting'))
  ) {
    return record;
  }

  if (record['@graph']) {
    const found = findJobPostingObject(record['@graph']);
    if (found) return found;
  }

  for (const val of Object.values(record)) {
    if (val && typeof val === 'object') {
      const found = findJobPostingObject(val);
      if (found) return found;
    }
  }
  return null;
}

function extractJsonLdJobPosting($: ReturnType<typeof load>): ScrapedJobPayload['jsonLd'] {
  let result: ScrapedJobPayload['jsonLd'] = null;

  $('script[type="application/ld+json"]').each((_, el) => {
    if (result) return;
    const raw = $(el).text().trim();
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as unknown;
      const job = findJobPostingObject(parsed);
      if (!job) return;

      const org = job.hiringOrganization as Record<string, unknown> | string | undefined;
      const companyName =
        typeof org === 'string'
          ? org
          : typeof org?.name === 'string'
            ? org.name
            : undefined;

      const rawLocation = Array.isArray(job.jobLocation) ? job.jobLocation[0] : job.jobLocation;
      const address = (rawLocation as Record<string, unknown> | undefined)?.address as
        | Record<string, unknown>
        | string
        | undefined;

      let streetAddress: string | undefined;
      let cityStateZip: string | undefined;

      if (typeof address === 'string') {
        cityStateZip = address.trim();
      } else if (address && typeof address === 'object') {
        if (typeof address.streetAddress === 'string') {
          streetAddress = address.streetAddress.trim();
        }
        const city = typeof address.addressLocality === 'string' ? address.addressLocality.trim() : '';
        const region = typeof address.addressRegion === 'string' ? address.addressRegion.trim() : '';
        const postal = typeof address.postalCode === 'string' ? address.postalCode.trim() : '';
        const cityState = [city, region].filter(Boolean).join(', ');
        cityStateZip = [cityState, postal].filter(Boolean).join(' ').trim() || undefined;
      }

      const rawSkills = job.skills;
      const skills = Array.isArray(rawSkills)
        ? rawSkills.filter((s): s is string => typeof s === 'string')
        : typeof rawSkills === 'string'
          ? rawSkills.split(/[,;]/).map((s) => s.trim()).filter(Boolean)
          : undefined;

      result = {
        title: typeof job.title === 'string' ? job.title.trim() : undefined,
        companyName: companyName ? companyName.trim() : undefined,
        streetAddress,
        cityStateZip,
        description:
          typeof job.description === 'string'
            ? htmlToPlainText(job.description)
            : undefined,
        industry: typeof job.industry === 'string' ? job.industry.trim() : undefined,
        skills,
      };
    } catch {
      // Malformed JSON-LD blocks are common on third-party sites; skip and continue.
    }
  });

  return result;
}

function extractNextDataJob($: ReturnType<typeof load>): ScrapedJobPayload['jsonLd'] {
  const raw = $('script#__NEXT_DATA__').first().text().trim();
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as unknown;
    const stack: unknown[] = [parsed];
    let visited = 0;

    while (stack.length > 0 && visited < 400) {
      const node = stack.pop();
      visited++;
      if (!node || typeof node !== 'object') continue;
      if (Array.isArray(node)) {
        for (const item of node) stack.push(item);
        continue;
      }

      const rec = node as Record<string, unknown>;
      const title =
        typeof rec.title === 'string'
          ? rec.title
          : typeof rec.jobTitle === 'string'
            ? rec.jobTitle
            : undefined;
      const desc =
        typeof rec.description === 'string'
          ? rec.description
          : typeof rec.content === 'string'
            ? rec.content
            : undefined;
      const companyRaw = rec.companyName ?? rec.company ?? rec.advertiser;
      const companyName =
        typeof companyRaw === 'string'
          ? companyRaw
          : companyRaw &&
              typeof companyRaw === 'object' &&
              typeof (companyRaw as Record<string, unknown>).description === 'string'
            ? String((companyRaw as Record<string, unknown>).description)
            : companyRaw &&
                typeof companyRaw === 'object' &&
                typeof (companyRaw as Record<string, unknown>).name === 'string'
              ? String((companyRaw as Record<string, unknown>).name)
              : undefined;

      if (title && desc && desc.length > 120 && companyName) {
        const locRaw = rec.location;
        const cityStateZip =
          typeof locRaw === 'string'
            ? locRaw
            : locRaw &&
                typeof locRaw === 'object' &&
                typeof (locRaw as Record<string, unknown>).label === 'string'
              ? String((locRaw as Record<string, unknown>).label)
              : undefined;

        return {
          title: title.trim(),
          companyName: companyName.trim(),
          cityStateZip: cityStateZip?.trim(),
          description: htmlToPlainText(desc),
        };
      }

      for (const val of Object.values(rec)) {
        if (val && typeof val === 'object') stack.push(val);
      }
    }
  } catch {
    // Ignore malformed __NEXT_DATA__ payloads.
  }

  return null;
}

function firstSelectorText($: ReturnType<typeof load>, selectors: string[], maxLen = 140): string {
  for (const selector of selectors) {
    const el = $(selector).first();
    if (el.length === 0) continue;
    const raw = (el.attr('content') || el.text() || '').replace(/\s+/g, ' ').trim();
    if (raw && raw.length <= maxLen) {
      return raw;
    }
  }
  return '';
}

export function extractScrapedJobPayload(url: string, html: string): ScrapedJobPayload {
  const $ = load(html);

  // Extract structured JSON payloads before pruning <script> tags.
  const jsonLd = extractJsonLdJobPosting($);
  const nextData = jsonLd ? null : extractNextDataJob($);

  const pageTitle =
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('title').first().text().replace(/\s+/g, ' ').trim();
  const siteName = $('meta[property="og:site_name"]').attr('content')?.trim() || '';
  const metaDescription =
    $('meta[property="og:description"]').attr('content')?.trim() ||
    $('meta[name="description"]').attr('content')?.trim() ||
    '';

  // Remove non-content chrome before querying visible DOM selectors.
  $(NOISE_SELECTORS).remove();

  const domTitle = firstSelectorText($, TITLE_SELECTORS, 120);
  const domCompany = firstSelectorText($, COMPANY_SELECTORS, 90);
  const domLocation = firstSelectorText($, LOCATION_SELECTORS, 90);

  let domDescription = '';
  for (const selector of DESCRIPTION_SELECTORS) {
    const el = $(selector).first();
    if (el.length === 0) continue;
    const extracted = htmlToPlainText(el.html() || '');
    if (extracted.length >= 120) {
      domDescription = extracted;
      break;
    }
  }

  const bodyFallback = htmlToPlainText($('body').html() || html);
  const baseStructured = jsonLd ?? nextData;

  const mergedStructured: ScrapedJobPayload['jsonLd'] =
    baseStructured || domTitle || domCompany || domLocation || domDescription
      ? {
          title: baseStructured?.title || domTitle || undefined,
          companyName: baseStructured?.companyName || domCompany || undefined,
          streetAddress: baseStructured?.streetAddress,
          cityStateZip: baseStructured?.cityStateZip || domLocation || undefined,
          description: baseStructured?.description || domDescription || undefined,
          industry: baseStructured?.industry,
          skills: baseStructured?.skills,
        }
      : null;

  const extractionMethod: ExtractionMethod = jsonLd
    ? 'json-ld'
    : nextData
      ? 'next-data'
      : 'cheerio-dom';

  const primaryText = mergedStructured?.description || domDescription;
  const text =
    primaryText && primaryText.length > 200
      ? `${primaryText}\n\n${bodyFallback.slice(0, 6000)}`.slice(0, 20_000)
      : bodyFallback.slice(0, 20_000);

  return {
    url,
    pageTitle,
    heading: domTitle,
    siteName,
    metaDescription,
    extractionMethod,
    jsonLd: mergedStructured,
    text,
  };
}
