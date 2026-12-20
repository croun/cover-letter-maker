import { extractMatchedSkills, inferDomain } from './skillsCatalog';

export interface ParsedResume {
  fileName: string;
  yourName: string;
  phone: string;
  email: string;
  yourCityState: string;
  yearsExperience: string;
  field: string;
  skills: string[];
  previousJobTitle: string;
  previousCompany: string;
  bullets: string[];
  rawText: string;
}

const SECTION_HEADINGS = /^(?:experience|work experience|professional experience|employment(?: history)?|education|skills|technical skills|core competencies|projects|summary|professional summary|profile|certifications|awards)\b/i;

function cleanLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim();
}

export async function extractTextFromResumeFile(file: File): Promise<string> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || file.type === 'text/plain') {
    return await file.text();
  }

  if (
    lowerName.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const mammoth = await import('mammoth');
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  }

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      let lastY: number | null = null;
      let pageLines = '';

      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          pageLines += '\n';
        } else if (pageLines && !pageLines.endsWith(' ') && !pageLines.endsWith('\n')) {
          pageLines += ' ';
        }
        pageLines += item.str;
        if (y !== null) lastY = y;
      }

      pageTexts.push(pageLines.trim());
    }

    return pageTexts.join('\n\n');
  }

  throw new Error('Unsupported file type. Upload a PDF, DOCX, or TXT resume.');
}

function extractName(lines: string[]): string {
  for (const raw of lines.slice(0, 6)) {
    const line = cleanLine(raw);
    if (!line || line.length > 48) continue;
    if (/@|https?:\/\/|linkedin\.com|github\.com|\d{3}[-.)\s]\d{3}/i.test(line)) continue;
    if (/^(?:resume|curriculum vitae|cv)$/i.test(line)) continue;
    if (SECTION_HEADINGS.test(line)) continue;

    // Strip trailing credentials like ", MBA" or "| Software Engineer".
    const candidate = line.split(/[|•—–]/)[0].trim();
    const words = candidate.split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && words.every((w) => /^[A-Za-z][A-Za-z'.-]*$/.test(w))) {
      return candidate;
    }
  }
  return '';
}

function extractEmail(text: string): string {
  const match = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.exec(text);
  return match ? match[0] : '';
}

function extractPhone(text: string): string {
  // Supports US/Canada formats as well as international mobile formats like +63 917 123 4567 or 0917-123-4567.
  const intlPhMatch = /(?:\+63[\s.-]?9\d{2}|09\d{2})[\s.-]?\d{3}[\s.-]?\d{4}\b/.exec(text);
  if (intlPhMatch) return cleanLine(intlPhMatch[0]);

  const usMatch = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/.exec(text);
  return usMatch ? cleanLine(usMatch[0]) : '';
}

const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS',
  'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY',
  'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV',
  'WI', 'WY', 'DC',
]);

function extractCityState(lines: string[]): string {
  const headerText = lines.slice(0, 8).join('\n');
  const usMatches = headerText.matchAll(/\b([A-Z][a-zA-Z.' -]{1,25}),\s*([A-Z]{2})\b/g);
  for (const match of usMatches) {
    if (US_STATE_CODES.has(match[2])) {
      return cleanLine(`${match[1]}, ${match[2]}`);
    }
  }

  // Fallback for common international locations (e.g., "Makati, Metro Manila", "Cebu City, Philippines", "London, UK")
  const intlMatch =
    /\b([A-Z][a-zA-Z.' -]{2,22},\s*(?:Metro Manila|Philippines|NCR|UK|Canada|Australia|Germany|France|Singapore|India|Ireland|Netherlands))\b/i.exec(
      headerText
    );
  return intlMatch ? cleanLine(intlMatch[1]) : '';
}

function extractYearsExperience(text: string, now: Date = new Date()): string {
  const explicit = /\b(\d{1,2})\+?\s+years?\s+(?:of\s+)?(?:professional\s+|industry\s+)?experience\b/i.exec(
    text
  );
  if (explicit) {
    return explicit[1];
  }

  // Estimate from earliest work year in the Experience section.
  const expLines = extractExperienceLines(text);
  const source = expLines.length > 0 ? expLines.join('\n') : text;
  const years = [...source.matchAll(/\b(199\d|20[0-2]\d)\b/g)]
    .map((m) => Number(m[1]))
    .filter((y) => y <= now.getFullYear() && y >= now.getFullYear() - 35);

  if (years.length > 0) {
    const earliest = Math.min(...years);
    const span = Math.max(1, now.getFullYear() - earliest);
    return String(span);
  }

  return '';
}

function extractExperienceLines(text: string): string[] {
  const lines = text.split('\n').map(cleanLine).filter(Boolean);
  let inExperience = false;
  const result: string[] = [];

  for (const line of lines) {
    if (/^(?:work\s+|professional\s+)?(?:experience|employment(?:\s+history)?)\s*:?$/i.test(line)) {
      inExperience = true;
      continue;
    }
    if (
      inExperience &&
      /^(?:education|skills|technical skills|certifications|awards|publications|interests|volunteer)\s*:?$/i.test(
        line
      )
    ) {
      break;
    }
    if (inExperience) {
      result.push(line);
    }
  }

  return result;
}

function extractRecentRoleAndCompany(expLines: string[]): {
  previousJobTitle: string;
  previousCompany: string;
} {
  const dateRangePattern =
    /(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\b(?:19|20)\d{2})\s*[-–—to]+\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\b(?:19|20)\d{2})/i;
  const roleKeyword =
    /\b(engineer|developer|analyst|manager|designer|director|lead|specialist|coordinator|consultant|architect|scientist|intern|associate|officer|strategist|administrator|researcher|producer|editor|writer)\b/i;

  for (let i = 0; i < Math.min(expLines.length, 14); i++) {
    const line = expLines[i];
    if (/^[•\-–—*]/.test(line)) continue;

    // Strip date range from the line so we can inspect title & company cleanly.
    const withoutDate = cleanLine(line.replace(dateRangePattern, '').replace(/[|•]\s*$/, ''));
    if (!withoutDate) continue;

    // Pattern 1: "Senior Product Analyst — Harborview Commerce" or "Senior Product Analyst | Harborview Commerce"
    const sepMatch = /^(.+?)\s+(?:[|•—–]|at|@|-)\s+(.+?)$/.exec(withoutDate);
    if (sepMatch) {
      const left = cleanLine(sepMatch[1]);
      const right = cleanLine(sepMatch[2]).replace(/,\s*[A-Z][a-zA-Z ]+,\s*[A-Z]{2}$/, '');
      if (roleKeyword.test(left) && !roleKeyword.test(right)) {
        return { previousJobTitle: left, previousCompany: right };
      }
      if (roleKeyword.test(right) && !roleKeyword.test(left)) {
        return { previousJobTitle: right, previousCompany: left };
      }
      return { previousJobTitle: left, previousCompany: right };
    }

    // Pattern 2: Title on line i, Company on line i+1 (or vice versa)
    const nextLine = expLines[i + 1];
    if (nextLine && !/^[•\-–—*]/.test(nextLine)) {
      const nextClean = cleanLine(nextLine.replace(dateRangePattern, '').replace(/[|•]\s*$/, ''));
      if (nextClean && nextClean.length <= 70 && withoutDate.length <= 70) {
        if (roleKeyword.test(withoutDate) && !roleKeyword.test(nextClean)) {
          return {
            previousJobTitle: withoutDate,
            previousCompany: nextClean.split(/[|•]/)[0].trim(),
          };
        }
        if (roleKeyword.test(nextClean) && !roleKeyword.test(withoutDate)) {
          return {
            previousJobTitle: nextClean.split(/[|•]/)[0].trim(),
            previousCompany: withoutDate.split(/[|•]/)[0].trim(),
          };
        }
      }
    }
  }

  return { previousJobTitle: '', previousCompany: '' };
}

function extractBullets(expLines: string[], allLines: string[]): string[] {
  const source = expLines.length > 0 ? expLines : allLines;
  const bullets: string[] = [];

  for (const line of source) {
    const bulletMatch = /^[•\-–—*▪◦]\s+(.+)$/.exec(line);
    if (bulletMatch) {
      const text = cleanLine(bulletMatch[1]);
      if (text.length >= 25) {
        bullets.push(text);
      }
    }
  }

  // Fallback for resumes whose PDF text lost bullet glyphs: pick action-verb lines.
  if (bullets.length === 0) {
    const actionVerbStart =
      /^(?:Led|Built|Designed|Developed|Created|Managed|Launched|Improved|Reduced|Increased|Delivered|Architected|Automated|Redesigned|Partnered|Spearheaded|Implemented|Optimized|Scaled|Analyzed|Directed|Owned|Shipped|Streamlined|Grew|Drove)\b/;
    for (const line of source) {
      if (actionVerbStart.test(line) && line.length >= 30) {
        bullets.push(line);
      }
    }
  }

  return bullets;
}

export function parseResumeText(rawText: string, fileName = 'Resume', now: Date = new Date()): ParsedResume {
  const normalized = rawText.replace(/\r/g, '\n').trim();
  const lines = normalized.split('\n').map(cleanLine).filter(Boolean);
  const expLines = extractExperienceLines(normalized);

  const yourName = extractName(lines);
  const email = extractEmail(normalized);
  const phone = extractPhone(normalized);
  const yourCityState = extractCityState(lines);
  const yearsExperience = extractYearsExperience(normalized, now);
  const skills = extractMatchedSkills(normalized);
  const field = inferDomain(normalized);
  const { previousJobTitle, previousCompany } = extractRecentRoleAndCompany(expLines);
  const bullets = extractBullets(expLines, lines);

  return {
    fileName,
    yourName,
    phone,
    email,
    yourCityState,
    yearsExperience,
    field,
    skills,
    previousJobTitle,
    previousCompany,
    bullets,
    rawText: normalized,
  };
}
