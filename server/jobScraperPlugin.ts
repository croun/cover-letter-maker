import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import {
  extractScrapedJobPayload,
  htmlToPlainText,
  type ScrapedJobPayload,
} from '../src/lib/jobHtmlExtractor';

const MAX_HTML_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12_000;

interface StreamRequest {
  method?: string;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  destroy: () => void;
}

interface JsonResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body: string) => void;
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  const match172 = /^172\.(\d+)\./.exec(lower);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  return false;
}

async function tryPublicAtsApi(
  targetUrl: URL,
  signal: AbortSignal
): Promise<ScrapedJobPayload | null> {
  const host = targetUrl.hostname.toLowerCase();

  // Official public Greenhouse Job Board API
  if (host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') {
    const match = /^\/([^/]+)\/jobs\/(\d+)/.exec(targetUrl.pathname);
    if (match) {
      const [, board, jobId] = match;
      const apiUrl = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${encodeURIComponent(jobId)}`;
      const res = await fetch(apiUrl, { signal, headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = (await res.json()) as {
          title?: string;
          company_name?: string;
          location?: { name?: string };
          content?: string;
        };
        const text = json.content ? htmlToPlainText(json.content) : '';
        return {
          url: targetUrl.toString(),
          pageTitle: json.title ?? '',
          heading: json.title ?? '',
          siteName: json.company_name ?? board,
          metaDescription: '',
          extractionMethod: 'ats-api',
          jsonLd: {
            title: json.title,
            companyName: json.company_name || board,
            cityStateZip: json.location?.name,
            description: text,
          },
          text,
        };
      }
    }
  }

  // Official public Lever Postings API
  if (host === 'jobs.lever.co') {
    const match = /^\/([^/]+)\/([0-9a-f-]{8,})/i.exec(targetUrl.pathname);
    if (match) {
      const [, company, postingId] = match;
      const apiUrl = `https://api.lever.co/v0/postings/${encodeURIComponent(company)}/${encodeURIComponent(postingId)}`;
      const res = await fetch(apiUrl, { signal, headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = (await res.json()) as {
          text?: string;
          categories?: { location?: string; team?: string };
          descriptionPlain?: string;
          lists?: Array<{ text?: string; content?: string }>;
          additionalPlain?: string;
        };
        const listSections = (json.lists ?? [])
          .map((item) => `${item.text ?? ''}\n${htmlToPlainText(item.content ?? '')}`)
          .join('\n\n');
        const fullText = [json.descriptionPlain ?? '', listSections, json.additionalPlain ?? '']
          .filter(Boolean)
          .join('\n\n')
          .trim();
        const formattedCompany = company
          .split(/[-_]/)
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ');
        return {
          url: targetUrl.toString(),
          pageTitle: json.text ?? '',
          heading: json.text ?? '',
          siteName: formattedCompany,
          metaDescription: '',
          extractionMethod: 'ats-api',
          jsonLd: {
            title: json.text,
            companyName: formattedCompany,
            cityStateZip: json.categories?.location,
            description: fullText,
          },
          text: fullText,
        };
      }
    }
  }

  // Official public Ashby Job Board API
  if (host === 'jobs.ashbyhq.com') {
    const match = /^\/([^/]+)\/([0-9a-f-]{8,})/i.exec(targetUrl.pathname);
    if (match) {
      const [, board, jobId] = match;
      const apiUrl = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`;
      const res = await fetch(apiUrl, { signal, headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = (await res.json()) as {
          jobs?: Array<{
            id?: string;
            title?: string;
            location?: string;
            descriptionHtml?: string;
            descriptionPlain?: string;
          }>;
        };
        const found = (json.jobs ?? []).find((j) => j.id === jobId);
        if (found) {
          const text =
            found.descriptionPlain ||
            (found.descriptionHtml ? htmlToPlainText(found.descriptionHtml) : '');
          const formattedCompany = board
            .split(/[-_]/)
            .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
            .join(' ');
          return {
            url: targetUrl.toString(),
            pageTitle: found.title ?? '',
            heading: found.title ?? '',
            siteName: formattedCompany,
            metaDescription: '',
            extractionMethod: 'ats-api',
            jsonLd: {
              title: found.title,
              companyName: formattedCompany,
              cityStateZip: found.location,
              description: text,
            },
            text,
          };
        }
      }
    }
  }

  // Official public SmartRecruiters Posting API
  if (host === 'jobs.smartrecruiters.com') {
    const match = /^\/([^/]+)\/(\d+)/.exec(targetUrl.pathname);
    if (match) {
      const [, company, postingId] = match;
      const apiUrl = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(company)}/postings/${encodeURIComponent(postingId)}`;
      const res = await fetch(apiUrl, { signal, headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = (await res.json()) as {
          name?: string;
          company?: { name?: string };
          location?: { city?: string; region?: string; country?: string };
          jobAd?: {
            sections?: Record<string, { title?: string; text?: string }>;
          };
        };
        const sections = Object.values(json.jobAd?.sections ?? {})
          .map((sec) => `${sec.title ?? ''}\n${htmlToPlainText(sec.text ?? '')}`)
          .join('\n\n')
          .trim();
        const cityState = [json.location?.city, json.location?.region, json.location?.country]
          .filter(Boolean)
          .join(', ');
        return {
          url: targetUrl.toString(),
          pageTitle: json.name ?? '',
          heading: json.name ?? '',
          siteName: json.company?.name ?? company,
          metaDescription: '',
          extractionMethod: 'ats-api',
          jsonLd: {
            title: json.name,
            companyName: json.company?.name ?? company,
            cityStateZip: cityState || undefined,
            description: sections,
          },
          text: sections,
        };
      }
    }
  }

  return null;
}

function attachMiddleware(server: ViteDevServer | PreviewServer) {
  server.middlewares.use('/api/scrape-job', (rawReq, rawRes, next) => {
    const req = rawReq as unknown as StreamRequest;
    const res = rawRes as unknown as JsonResponse;

    if (req.method !== 'POST') {
      next();
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk);
      if (body.length > 64 * 1024) {
        req.destroy();
      }
    });

    req.on('end', async () => {
      const sendJson = (status: number, payload: unknown) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(payload));
      };

      try {
        const parsedBody = JSON.parse(body || '{}') as { url?: string };
        const rawUrl = (parsedBody.url ?? '').trim();

        let targetUrl: URL;
        try {
          targetUrl = new URL(rawUrl);
        } catch {
          sendJson(400, { error: 'Enter a valid http:// or https:// job posting URL.' });
          return;
        }

        if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
          sendJson(400, { error: 'Only http:// and https:// URLs are supported.' });
          return;
        }

        if (isBlockedHost(targetUrl.hostname)) {
          sendJson(400, { error: 'Local and private network URLs are not allowed.' });
          return;
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
          const atsPayload = await tryPublicAtsApi(targetUrl, controller.signal);
          if (atsPayload && atsPayload.text) {
            sendJson(200, atsPayload);
            return;
          }

          const response = await fetch(targetUrl.toString(), {
            method: 'GET',
            redirect: 'follow',
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
              Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.9',
            },
          });

          if (!response.ok) {
            sendJson(502, {
              error: `The job site blocked direct scraping (HTTP ${response.status}). Use the 1-click Browser Clipper or paste the job text below.`,
            });
            return;
          }

          const html = (await response.text()).slice(0, MAX_HTML_BYTES);
          const payload = extractScrapedJobPayload(response.url || targetUrl.toString(), html);

          if (!payload.text && !payload.jsonLd?.description) {
            sendJson(422, {
              error:
                'No readable job text was found on that page. Use the 1-click Browser Clipper or paste the job text below.',
            });
            return;
          }

          sendJson(200, payload);
        } finally {
          clearTimeout(timeout);
        }
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'AbortError'
            ? 'The job site took too long to respond. Use the 1-click Browser Clipper or paste the job text below.'
            : 'Could not fetch that job posting URL. Use the 1-click Browser Clipper or paste the job text below.';
        sendJson(502, { error: message });
      }
    });
  });
}

export function jobScraperPlugin(): Plugin {
  return {
    name: 'cover-letter-maker-job-scraper',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
    },
  };
}
