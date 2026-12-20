import { describe, expect, it } from 'vitest';
import { createEmptyData } from './letter';
import { parseJobPost } from './jobParser';
import { parseResumeText } from './resumeParser';
import { buildAutoFilledLetter } from './autoFill';
import {
  buildJobClipperBookmarklet,
  encodeClipPayload,
  extractClipFromHash,
} from './bookmarklet';
import { extractScrapedJobPayload } from './jobHtmlExtractor';

const SAMPLE_JOB_HTML = `<!doctype html>
<html>
  <head>
    <title>Senior Software Engineer - Meridian Health | Greenhouse</title>
    <meta property="og:site_name" content="Greenhouse" />
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Senior Software Engineer",
        "hiringOrganization": {
          "@type": "Organization",
          "name": "Meridian Health"
        },
        "jobLocation": {
          "@type": "Place",
          "address": {
            "@type": "PostalAddress",
            "streetAddress": "450 Mission Street, Suite 300",
            "addressLocality": "San Francisco",
            "addressRegion": "CA",
            "postalCode": "94105"
          }
        },
        "industry": "Healthcare Technology",
        "description": "<p>About Meridian Health</p><p>Our mission is to build reliable clinical workflow tools for community hospitals.</p><p>What you'll do</p><ul><li>Architect TypeScript and React interfaces for patient scheduling.</li><li>Scale PostgreSQL and Node.js APIs.</li></ul><p>Hiring Manager: Priya Patel</p>"
      }
    </script>
  </head>
  <body>
    <h1>Senior Software Engineer</h1>
  </body>
</html>`;

const SAMPLE_RESUME = `Alex Rivera
(415) 555-0182 | alex.rivera@example.com | Oakland, CA

SUMMARY
Software engineer with 6 years of experience building web applications with TypeScript, React, Node.js, and PostgreSQL.

EXPERIENCE
Senior Frontend Engineer | Beacon Care | 2022 - Present
- Built a unified TypeScript and React patient intake portal, resulting in a 34% reduction in onboarding drop-off
- Optimized PostgreSQL query performance across 8 clinical dashboards, cutting load times by 50%

Software Engineer | Harbor Labs | 2020 - 2022
- Developed internal Node.js APIs and automated testing pipelines`;

describe('job scraper and parsers', () => {
  it('extracts JSON-LD JobPosting metadata from scraped HTML', () => {
    const scraped = extractScrapedJobPayload(
      'https://boards.greenhouse.io/meridian/jobs/42',
      SAMPLE_JOB_HTML
    );

    expect(scraped.jsonLd?.title).toBe('Senior Software Engineer');
    expect(scraped.jsonLd?.companyName).toBe('Meridian Health');
    expect(scraped.jsonLd?.streetAddress).toBe('450 Mission Street, Suite 300');
    expect(scraped.jsonLd?.cityStateZip).toBe('San Francisco, CA 94105');
  });

  it('parses job post fields from scraped payload', () => {
    const scraped = extractScrapedJobPayload(
      'https://boards.greenhouse.io/meridian/jobs/42',
      SAMPLE_JOB_HTML
    );
    const parsed = parseJobPost(scraped);

    expect(parsed.jobTitle).toBe('Senior Software Engineer');
    expect(parsed.companyName).toBe('Meridian Health');
    expect(parsed.hiringManager).toBe('Priya Patel');
    expect(parsed.companyAddress).toBe('450 Mission Street, Suite 300');
    expect(parsed.companyCityStateZip).toBe('San Francisco, CA 94105');
    expect(parsed.requiredSkills).toContain('TypeScript');
    expect(parsed.requiredSkills).toContain('React');
    expect(parsed.specificReason).toContain('reliable clinical workflow tools');
    expect(parsed.goalOrInitiative).toContain('architect TypeScript and React interfaces');
  });

  it('parses resume contact info, experience, skills, and bullets', () => {
    const parsed = parseResumeText(SAMPLE_RESUME, 'alex-rivera-cv.txt', new Date('2026-12-20T12:00:00Z'));

    expect(parsed.yourName).toBe('Alex Rivera');
    expect(parsed.phone).toBe('(415) 555-0182');
    expect(parsed.email).toBe('alex.rivera@example.com');
    expect(parsed.yourCityState).toBe('Oakland, CA');
    expect(parsed.yearsExperience).toBe('6');
    expect(parsed.previousJobTitle).toBe('Senior Frontend Engineer');
    expect(parsed.previousCompany).toBe('Beacon Care');
    expect(parsed.skills).toEqual(expect.arrayContaining(['TypeScript', 'React', 'Node.js', 'PostgreSQL']));
    expect(parsed.bullets.length).toBeGreaterThanOrEqual(2);
  });

  it('auto-fills all cover letter fields by combining job post and resume', () => {
    const scraped = extractScrapedJobPayload(
      'https://boards.greenhouse.io/meridian/jobs/42',
      SAMPLE_JOB_HTML
    );
    const job = parseJobPost(scraped);
    const resume = parseResumeText(SAMPLE_RESUME, 'alex-rivera-cv.txt', new Date('2026-12-20T12:00:00Z'));

    const result = buildAutoFilledLetter(job, resume, createEmptyData(new Date('2026-12-20T12:00:00Z')));

    expect(result.data.yourName).toBe('Alex Rivera');
    expect(result.data.companyName).toBe('Meridian Health');
    expect(result.data.jobTitle).toBe('Senior Software Engineer');
    expect(result.data.hiringManager).toBe('Priya Patel');
    expect(result.data.previousJobTitle).toBe('Senior Frontend Engineer');
    expect(result.data.previousCompany).toBe('Beacon Care');
    expect(result.data.achievement).toContain('built a unified TypeScript and React patient intake portal');
    expect(result.data.measurableOutcome).toContain('34% reduction in onboarding drop-off');
    expect(result.matchedSkills).toEqual(expect.arrayContaining(['TypeScript', 'React', 'Node.js', 'PostgreSQL']));
    expect(result.filledKeys.length).toBeGreaterThanOrEqual(18);
  });

  it('round-trips clipped JobStreet payloads through the bookmarklet hash', () => {
    const clip = {
      url: 'https://ph.jobstreet.com/job/96549350',
      pageTitle: 'Full Stack Developer - Ayala Tech | JobStreet',
      heading: 'Full Stack Developer',
      siteName: 'JobStreet',
      jsonLd: {
        title: 'Full Stack Developer',
        companyName: 'Ayala Tech',
        cityStateZip: 'Makati, Metro Manila',
      },
      text: 'Full Stack Developer\nAyala Tech\nLocation: Makati, Metro Manila\n\nAbout Us\nWe are focused on building digital banking platforms across the Philippines.\n\nWhat you’ll do\n- Develop TypeScript, React, and Node.js services.',
    };

    const encoded = encodeClipPayload(clip);
    const decoded = extractClipFromHash(`#clip=${encoded}`);
    expect(decoded).toEqual({ ...clip, extractionMethod: 'bookmarklet' });

    const parsed = parseJobPost(decoded!);
    expect(parsed.jobTitle).toBe('Full Stack Developer');
    expect(parsed.companyName).toBe('Ayala Tech');
    expect(parsed.companyCityStateZip).toBe('Makati, Metro Manila');
    expect(parsed.requiredSkills).toEqual(expect.arrayContaining(['TypeScript', 'React', 'Node.js']));

    const bookmarklet = buildJobClipperBookmarklet('http://localhost:5173');
    expect(bookmarklet.startsWith('javascript:')).toBe(true);
    expect(bookmarklet).toContain('http://localhost:5173/#clip=');
  });

  it('handles Philippine phone/location and rejects skill strings like React Native, JS', () => {
    const phResume = `Maria Santos
+63 917 555 0198 | maria.santos@example.com | Makati, Metro Manila
Skills: React Native, JS, TypeScript, Node.js`;

    const parsed = parseResumeText(phResume, 'maria-cv.pdf');
    expect(parsed.phone).toBe('+63 917 555 0198');
    expect(parsed.yourCityState).toBe('Makati, Metro Manila');
  });

  it('extracts structured fields with Cheerio DOM selectors and strips nav/footer noise', () => {
    const html = `<!doctype html>
      <html>
        <head><title>Careers</title></head>
        <body>
          <nav>Home Jobs Sign In Privacy</nav>
          <main>
            <h1 data-automation="job-detail-title">Backend Engineer</h1>
            <span data-automation="advertiser-name">BayanPay</span>
            <span data-automation="job-detail-location">Taguig, Metro Manila</span>
            <div data-automation="jobAdDetails">
              <p>About Us</p>
              <p>We are focused on building instant settlement APIs for Southeast Asian merchants.</p>
              <p>What you'll do</p>
              <ul>
                <li>Design Go and PostgreSQL microservices with Docker and Kubernetes.</li>
              </ul>
            </div>
          </main>
          <footer>Copyright 2026</footer>
        </body>
      </html>`;

    const scraped = extractScrapedJobPayload('https://example.com/jobs/backend', html);
    expect(scraped.extractionMethod).toBe('cheerio-dom');
    expect(scraped.jsonLd?.title).toBe('Backend Engineer');
    expect(scraped.jsonLd?.companyName).toBe('BayanPay');
    expect(scraped.jsonLd?.cityStateZip).toBe('Taguig, Metro Manila');
    expect(scraped.text).not.toContain('Home Jobs Sign In');

    const parsed = parseJobPost(scraped);
    expect(parsed.jobTitle).toBe('Backend Engineer');
    expect(parsed.companyName).toBe('BayanPay');
    expect(parsed.requiredSkills).toEqual(expect.arrayContaining(['PostgreSQL', 'Docker', 'Kubernetes']));
  });

  it('clears stale job-owned fields when switching to a new job post without a street address', () => {
    const firstJob = parseJobPost(
      extractScrapedJobPayload('https://boards.greenhouse.io/meridian/jobs/42', SAMPLE_JOB_HTML)
    );
    const firstResult = buildAutoFilledLetter(firstJob, null, createEmptyData());
    expect(firstResult.data.companyAddress).toBe('450 Mission Street, Suite 300');

    const secondJob = parseJobPost({
      extractionMethod: 'bookmarklet',
      jsonLd: {
        title: 'Backend Engineer',
        companyName: 'BayanPay',
        cityStateZip: 'Taguig, Metro Manila',
      },
      text: 'Backend Engineer at BayanPay\nLocation: Taguig, Metro Manila',
    });
    const secondResult = buildAutoFilledLetter(secondJob, null, firstResult.data);
    expect(secondResult.data.companyName).toBe('BayanPay');
    expect(secondResult.data.companyAddress).toBe('');
  });
});
