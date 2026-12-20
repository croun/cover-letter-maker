import { extractKeywords, extractMatchedSkills, inferDomain } from './skillsCatalog';

export type ExtractionMethod =
  | 'ats-api'
  | 'json-ld'
  | 'next-data'
  | 'cheerio-dom'
  | 'bookmarklet'
  | 'pasted-text';

export interface ScrapedJobInput {
  url?: string;
  pageTitle?: string;
  heading?: string;
  siteName?: string;
  metaDescription?: string;
  extractionMethod?: ExtractionMethod;
  jsonLd?: {
    title?: string;
    companyName?: string;
    streetAddress?: string;
    cityStateZip?: string;
    description?: string;
    industry?: string;
    skills?: string[];
  } | null;
  text: string;
}

export interface ParsedJobPost {
  sourceUrl: string;
  extractionMethod: ExtractionMethod;
  jobTitle: string;
  companyName: string;
  hiringManager: string;
  companyAddress: string;
  companyCityStateZip: string;
  field: string;
  requiredSkills: string[];
  specificReason: string;
  goalOrInitiative: string;
  keywords: string[];
  rawText: string;
}

const JOB_BOARD_SITE_NAMES = new Set([
  'linkedin',
  'indeed',
  'glassdoor',
  'greenhouse',
  'lever',
  'ashby',
  'workday',
  'wellfound',
  'angelist',
  'y combinator',
  'hacker news',
  'remote ok',
  'we work remotely',
  'builtin',
  'built in',
  'ziprecruiter',
  'monster',
  'dice',
  'simplyhired',
  'smartrecruiters',
  'jobvite',
  'icims',
  'jobstreet',
  'seek',
  'kalibrr',
  'onlinejobs',
  'mynimo',
  'bossjob',
  'foundit',
  'monster',
]);

function cleanWhitespace(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function isJobBoardName(name: string): boolean {
  const lower = name.trim().toLowerCase();
  if (!lower) return true;
  for (const board of JOB_BOARD_SITE_NAMES) {
    if (lower === board || lower.includes(board)) {
      return true;
    }
  }
  return false;
}

function splitTitleAndCompany(rawTitle: string): { title?: string; company?: string } {
  const cleaned = cleanWhitespace(rawTitle)
    .replace(/\s*\|\s*(LinkedIn|Indeed|Glassdoor|Greenhouse|Lever|Ashby|Built In|Wellfound|JobStreet|SEEK|Kalibrr).*$/i, '')
    .replace(/\s*[-–—]\s*(Careers|Jobs|Hiring|Apply|JobStreet|SEEK).*$/i, '')
    .trim();

  // Common pattern: "Senior Frontend Engineer at Acme Corp"
  const atMatch = /^(.+?)\s+(?:at|@)\s+([A-Z][\w&.,' -]{1,50})$/.exec(cleaned);
  if (atMatch) {
    return { title: atMatch[1].trim(), company: atMatch[2].trim() };
  }

  // Common pattern: "Company Name - Senior Frontend Engineer" or "Senior Frontend Engineer - Company Name"
  const dashParts = cleaned.split(/\s+[-–—|]\s+/).map((p) => p.trim()).filter(Boolean);
  if (dashParts.length >= 2) {
    const roleHint = /\b(engineer|developer|analyst|manager|designer|director|lead|specialist|coordinator|consultant|architect|scientist|intern|associate|officer|representative|writer|editor|strategist|recruiter)\b/i;
    if (roleHint.test(dashParts[0]) && !roleHint.test(dashParts[1])) {
      return { title: dashParts[0], company: dashParts[1] };
    }
    if (roleHint.test(dashParts[1]) && !roleHint.test(dashParts[0])) {
      return { title: dashParts[1], company: dashParts[0] };
    }
    return { title: dashParts[0], company: dashParts[1] };
  }

  return { title: cleaned || undefined };
}

function extractLabeledValue(text: string, labels: string[]): string {
  for (const label of labels) {
    const pattern = new RegExp(`(?:^|\\n)\\s*${label}\\s*[:\\-–]\\s*([^\\n]{2,100})`, 'i');
    const match = pattern.exec(text);
    if (match) {
      return cleanWhitespace(match[1]);
    }
  }
  return '';
}

function extractHiringManager(text: string): string {
  const labeled = extractLabeledValue(text, [
    'hiring manager',
    'reports to',
    'reporting to',
    'recruiter',
    'contact',
  ]);
  if (labeled) {
    // Keep only a plausible person name (2-4 capitalized words) rather than a role title like "VP of Engineering".
    const personMatch = /^([A-Z][a-z]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-z'-]+)(?:\s*,.*)?$/.exec(labeled);
    if (personMatch && !/\b(VP|Director|Head|Manager|Lead|Chief|Team)\b/.test(personMatch[1])) {
      return personMatch[1];
    }
  }
  return 'Hiring Manager';
}

function extractAddressParts(text: string): { streetAddress: string; cityStateZip: string } {
  const streetPattern =
    /\b(\d{1,5}\s+[A-Z0-9][\w.' -]{2,40}\s+(?:Street|St\.?|Avenue|Ave\.?|Boulevard|Blvd\.?|Road|Rd\.?|Drive|Dr\.?|Lane|Ln\.?|Way|Plaza|Square|Parkway|Pkwy\.?)(?:,?\s*(?:Suite|Ste\.?|Floor|Fl\.?|#)\s*[\w-]+)?)\b/i;
  const streetMatch = streetPattern.exec(text);
  const streetAddress = streetMatch ? cleanWhitespace(streetMatch[1]) : '';

  const cityStateZipPattern =
    /\b([A-Z][a-zA-Z.' -]{1,30},\s*[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?)\b/;
  const intlLocationPattern =
    /\b([A-Z][a-zA-Z.' -]{2,26},\s*(?:Metro Manila|National Capital Region|NCR|Philippines|Cebu|Davao|Cavite|Laguna|Rizal|Bulacan|Pampanga|Singapore|UK|Canada|Australia|Remote))\b/i;
  const locationLine = extractLabeledValue(text, ['location', 'office', 'headquarters', 'hq', 'work location']);
  const cszMatch =
    cityStateZipPattern.exec(locationLine) ??
    intlLocationPattern.exec(locationLine) ??
    cityStateZipPattern.exec(text) ??
    intlLocationPattern.exec(text);
  let cityStateZip = cszMatch ? cleanWhitespace(cszMatch[1]) : '';

  if (!cityStateZip && locationLine) {
    cityStateZip = locationLine.split(/[|•;]/)[0].trim();
  }

  return { streetAddress, cityStateZip };
}

function extractSectionSnippet(text: string, headingPattern: RegExp): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    if (headingPattern.test(lines[i])) {
      const collected: string[] = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 7); j++) {
        const line = lines[j];
        if (line.length < 40 && /:$/.test(line)) break;
        collected.push(line);
        if (collected.join(' ').length > 260) break;
      }
      if (collected.length > 0) {
        return collected.join(' ');
      }
    }
  }
  return '';
}

function trimToClause(text: string, maxLen: number): string {
  const cleaned = cleanWhitespace(text.replace(/^[•\-–—*]\s*/, ''));
  if (!cleaned) return '';
  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] ?? cleaned;
  const noTrailingPunct = firstSentence.replace(/[.!?;:,]+$/, '').trim();
  if (noTrailingPunct.length <= maxLen) {
    return noTrailingPunct;
  }
  const cut = noTrailingPunct.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s]+$/, '');
}

function buildSpecificReason(text: string, companyName: string, metaDescription: string): string {
  const aboutBlock = extractSectionSnippet(
    text,
    /^(?:about\s+us|about\s+the\s+company|about\s+[\w&.' -]{2,30}|who\s+we\s+are|our\s+mission)\b/i
  );
  const candidate = aboutBlock || metaDescription;

  if (candidate) {
    const missionToMatch = /mission\s+(?:is\s+)?to\s+([^.!?\n]{15,130})/i.exec(candidate);
    if (missionToMatch) {
      const phrase = trimToClause(missionToMatch[1], 115);
      if (phrase.length >= 15) {
        return `its mission to ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`;
      }
    }

    const focusMatch =
      /(?:focused\s+on|building|creating|helping|empowering|delivering)\s+([^.!?\n]{15,130})/i.exec(
        candidate
      );
    if (focusMatch) {
      const phrase = trimToClause(focusMatch[1], 115);
      if (phrase.length >= 15) {
        return `its focus on ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}`;
      }
    }
  }

  const domain = inferDomain(text);
  if (domain) {
    return `its reputation for advancing ${domain} and delivering high-impact work`;
  }
  if (companyName) {
    return `its strong product focus and collaborative engineering culture`;
  }
  return '';
}

function buildGoalOrInitiative(text: string, jobTitle: string): string {
  const roleBlock = extractSectionSnippet(
    text,
    /^(?:what\s+you['’]?ll\s+do|in\s+this\s+role|responsibilities|the\s+role|key\s+responsibilities|your\s+impact)\b/i
  );

  if (roleBlock) {
    const bulletLines = roleBlock
      .split(/[•\n]/)
      .map((s) => cleanWhitespace(s))
      .filter((s) => s.length >= 20);
    const picked = bulletLines[0] ?? roleBlock;
    const stripped = picked
      .replace(/^(?:you\s+will|you['’]?ll|we\s+are\s+looking\s+for\s+someone\s+to|responsible\s+for)\s+/i, '')
      .trim();
    const clause = trimToClause(stripped, 110);
    if (clause.length >= 15) {
      // Convert leading base verb ("Design and ship...") into gerund or clean noun phrase after "contribute to".
      const lowerFirst = `${clause.charAt(0).toLowerCase()}${clause.slice(1)}`;
      return `your team’s efforts to ${lowerFirst}`;
    }
  }

  if (jobTitle) {
    return `your upcoming initiatives as ${/^[aeiou]/i.test(jobTitle) ? 'an' : 'a'} ${jobTitle}`;
  }
  return '';
}

export function parseJobPost(input: ScrapedJobInput): ParsedJobPost {
  const rawText = input.text.trim();
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);

  const titleSplit = splitTitleAndCompany(input.pageTitle || input.heading || lines[0] || '');

  let jobTitle =
    cleanWhitespace(input.jsonLd?.title || '') ||
    extractLabeledValue(rawText, ['job title', 'position', 'role', 'title']) ||
    (input.heading && input.heading.length <= 90 ? cleanWhitespace(input.heading) : '') ||
    titleSplit.title ||
    '';

  let companyName =
    cleanWhitespace(input.jsonLd?.companyName || '') ||
    extractLabeledValue(rawText, ['company', 'organization', 'employer']) ||
    (input.siteName && !isJobBoardName(input.siteName) ? cleanWhitespace(input.siteName) : '') ||
    (titleSplit.company && !isJobBoardName(titleSplit.company) ? titleSplit.company : '') ||
    '';

  // Fallback: look for "Join <Company>" or "At <Company>, we..."
  if (!companyName) {
    const atCompanyMatch = /(?:^|\n|\.\s+)(?:At|Join)\s+([A-Z][\w&.'-]{1,35}(?:\s+[A-Z][\w&.'-]{1,25}){0,2}),?\s+(?:we|our|you)\b/.exec(
      rawText
    );
    if (atCompanyMatch) {
      companyName = cleanWhitespace(atCompanyMatch[1]);
    }
  }

  // Strip company suffix if it accidentally stayed inside jobTitle.
  if (companyName && jobTitle.toLowerCase().endsWith(` at ${companyName.toLowerCase()}`)) {
    jobTitle = jobTitle.slice(0, jobTitle.length - (` at ${companyName}`).length).trim();
  }

  const hiringManager = extractHiringManager(rawText);
  const extractedAddress = extractAddressParts(rawText);
  const companyAddress = cleanWhitespace(input.jsonLd?.streetAddress || '') || extractedAddress.streetAddress;
  const companyCityStateZip =
    cleanWhitespace(input.jsonLd?.cityStateZip || '') || extractedAddress.cityStateZip;

  const combinedForSkills = `${jobTitle}\n${input.jsonLd?.industry || ''}\n${rawText}`;
  const catalogSkills = extractMatchedSkills(combinedForSkills);
  const jsonLdSkills = input.jsonLd?.skills ?? [];
  const requiredSkills = [...new Set([...jsonLdSkills, ...catalogSkills])];

  const field =
    (input.jsonLd?.industry ? cleanWhitespace(input.jsonLd.industry).toLowerCase() : '') ||
    inferDomain(combinedForSkills);

  const specificReason = buildSpecificReason(rawText, companyName, input.metaDescription || '');
  const goalOrInitiative = buildGoalOrInitiative(rawText, jobTitle);
  const keywords = extractKeywords(combinedForSkills);

  return {
    sourceUrl: input.url || '',
    extractionMethod: input.extractionMethod ?? (input.url ? 'cheerio-dom' : 'pasted-text'),
    jobTitle,
    companyName,
    hiringManager,
    companyAddress,
    companyCityStateZip,
    field,
    requiredSkills,
    specificReason,
    goalOrInitiative,
    keywords,
    rawText,
  };
}
