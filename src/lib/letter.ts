export interface CoverLetterData {
  yourName: string;
  phone: string;
  email: string;
  yourCityState: string;
  date: string;
  hiringManager: string;
  companyName: string;
  companyAddress: string;
  companyCityStateZip: string;
  jobTitle: string;
  yearsExperience: string;
  field: string;
  keySkill: string;
  previousJobTitle: string;
  previousCompany: string;
  achievement: string;
  measurableOutcome: string;
  competency: string;
  specificReason: string;
  goalOrInitiative: string;
}

export type CoverLetterFieldKey = keyof CoverLetterData;
export type IncludedFields = Record<CoverLetterFieldKey, boolean>;

export type FontOption = 'times' | 'georgia' | 'garamond';
export type PageSizeOption = 'letter' | 'a4';

export interface LetterStyleOptions {
  fontFamily: FontOption;
  fontSizePt: 10.5 | 11 | 12;
  pageSize: PageSizeOption;
}

export type LetterSegment =
  | { type: 'text'; text: string }
  | { type: 'field'; key: CoverLetterFieldKey };

export interface LetterDocument {
  headerName: LetterSegment[] | null;
  headerContact: LetterSegment[] | null;
  headerDate: LetterSegment[] | null;
  recipientLines: LetterSegment[][];
  salutation: LetterSegment[];
  paragraphs: LetterSegment[][];
  closingName: LetterSegment[] | null;
}

export const PLACEHOLDERS: Record<CoverLetterFieldKey, string> = {
  yourName: '[Your Name]',
  phone: '[Phone Number]',
  email: '[Email Address]',
  yourCityState: '[City, State]',
  date: '[Date]',
  hiringManager: '[Hiring Manager’s Name]',
  companyName: '[Company Name]',
  companyAddress: '[Company Address]',
  companyCityStateZip: '[City, State ZIP Code]',
  jobTitle: '[Job Title]',
  yearsExperience: '[number]',
  field: '[field]',
  keySkill: '[key skill]',
  previousJobTitle: '[Job Title]',
  previousCompany: '[Previous Company]',
  achievement: '[describe a relevant responsibility or achievement]',
  measurableOutcome: '[measurable outcome]',
  competency: '[relevant competency]',
  specificReason: '[specific reason]',
  goalOrInitiative: '[goal or initiative]',
};

export const ALL_FIELD_KEYS = Object.keys(PLACEHOLDERS) as CoverLetterFieldKey[];

export const FONT_CSS_MAP: Record<FontOption, string> = {
  times: '"Times New Roman", Times, Georgia, serif',
  georgia: 'Georgia, "Times New Roman", serif',
  garamond: '"EB Garamond", Garamond, "Times New Roman", serif',
};

export const DEFAULT_STYLE: LetterStyleOptions = {
  fontFamily: 'times',
  fontSizePt: 11,
  pageSize: 'letter',
};

export function createDefaultIncludedFields(): IncludedFields {
  const included = {} as IncludedFields;
  for (const key of ALL_FIELD_KEYS) {
    included[key] = true;
  }
  return included;
}

export function getDefaultDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now);
}

export function createEmptyData(now: Date = new Date()): CoverLetterData {
  return {
    yourName: '',
    phone: '',
    email: '',
    yourCityState: '',
    date: getDefaultDate(now),
    hiringManager: '',
    companyName: '',
    companyAddress: '',
    companyCityStateZip: '',
    jobTitle: '',
    yearsExperience: '',
    field: '',
    keySkill: '',
    previousJobTitle: '',
    previousCompany: '',
    achievement: '',
    measurableOutcome: '',
    competency: '',
    specificReason: '',
    goalOrInitiative: '',
  };
}

export function createSampleData(now: Date = new Date()): CoverLetterData {
  return {
    yourName: 'Jordan Lee',
    phone: '(617) 555-0194',
    email: 'jordan.lee@example.com',
    yourCityState: 'Cambridge, MA',
    date: getDefaultDate(now),
    hiringManager: 'Elena Alvarez',
    companyName: 'Northstar Analytics',
    companyAddress: '200 Clarendon Street, Suite 1400',
    companyCityStateZip: 'Boston, MA 02116',
    jobTitle: 'Senior Product Analyst',
    yearsExperience: 'five',
    field: 'product analytics and financial technology',
    keySkill: 'experimentation design and SQL modeling',
    previousJobTitle: 'Product Analyst',
    previousCompany: 'Harborview Commerce',
    achievement: 'redesigned the checkout funnel attribution pipeline and partnered with engineering to run 14 pricing experiments',
    measurableOutcome: 'an 18% lift in trial-to-paid conversion and 12 hours saved per week in manual reporting',
    competency: 'translate ambiguous business questions into measurable product decisions',
    specificReason: 'its focus on transparent forecasting tools for mid-market operations teams',
    goalOrInitiative: 'the upcoming self-serve reporting launch this year',
  };
}

export function fieldOrPlaceholder(
  data: CoverLetterData,
  key: CoverLetterFieldKey
): string {
  const trimmed = data[key].trim();
  return trimmed.length > 0 ? trimmed : PLACEHOLDERS[key];
}

export function getCompletionStats(
  data: CoverLetterData,
  included: IncludedFields = createDefaultIncludedFields()
): {
  filled: number;
  total: number;
  percent: number;
  missingFields: CoverLetterFieldKey[];
} {
  const activeKeys = ALL_FIELD_KEYS.filter((key) => included[key]);
  const missingFields = activeKeys.filter((key) => data[key].trim().length === 0);
  const filled = activeKeys.length - missingFields.length;
  const percent = activeKeys.length === 0 ? 100 : Math.round((filled / activeKeys.length) * 100);
  return { filled, total: activeKeys.length, percent, missingFields };
}

const t = (text: string): LetterSegment => ({ type: 'text', text });
const f = (key: CoverLetterFieldKey): LetterSegment => ({ type: 'field', key });

function joinSentences(sentences: LetterSegment[][]): LetterSegment[] {
  const result: LetterSegment[] = [];
  sentences.forEach((sentence, idx) => {
    if (idx > 0) result.push(t(' '));
    result.push(...sentence);
  });
  return result;
}

/**
 * Builds the structured letter segments while gracefully omitting any unchecked fields
 * so preview, PDF print, Word (.doc), and plain text stay grammatically natural and in sync.
 */
export function buildLetterDocument(
  included: IncludedFields = createDefaultIncludedFields()
): LetterDocument {
  const has = (key: CoverLetterFieldKey) => Boolean(included[key]);

  // Header
  const headerName = has('yourName') ? [f('yourName')] : null;
  const contactKeys = (['phone', 'email', 'yourCityState'] as const).filter(has);
  const headerContact =
    contactKeys.length > 0
      ? contactKeys.flatMap((key, idx) => (idx > 0 ? [t(' | '), f(key)] : [f(key)]))
      : null;
  const headerDate = has('date') ? [f('date')] : null;

  // Recipient block
  const recipientLines = (
    ['hiringManager', 'companyName', 'companyAddress', 'companyCityStateZip'] as const
  )
    .filter(has)
    .map((key) => [f(key)]);

  // Salutation
  const salutation: LetterSegment[] = has('hiringManager')
    ? [t('Dear '), f('hiringManager'), t(',')]
    : [t('Dear Hiring Manager,')];

  const paragraphs: LetterSegment[][] = [];

  // Paragraph 1: Opening
  const p1Sentences: LetterSegment[][] = [];
  if (has('jobTitle') && has('companyName')) {
    p1Sentences.push([
      t('I am writing to apply for the '),
      f('jobTitle'),
      t(' position at '),
      f('companyName'),
      t('.'),
    ]);
  } else if (has('jobTitle')) {
    p1Sentences.push([t('I am writing to apply for the '), f('jobTitle'), t(' position.')]);
  } else if (has('companyName')) {
    p1Sentences.push([
      t('I am writing to express my interest in joining '),
      f('companyName'),
      t('.'),
    ]);
  }

  const p1Prefix: LetterSegment[] = [];
  if (has('yearsExperience') && has('field')) {
    p1Prefix.push(t('With '), f('yearsExperience'), t(' years of experience in '), f('field'), t(', '));
  } else if (has('yearsExperience')) {
    p1Prefix.push(t('With '), f('yearsExperience'), t(' years of experience, '));
  } else if (has('field')) {
    p1Prefix.push(t('With my background in '), f('field'), t(', '));
  }

  if (has('keySkill')) {
    p1Sentences.push([
      ...p1Prefix,
      t('I have developed '),
      f('keySkill'),
      t(' that aligns with your team’s needs.'),
    ]);
  } else if (p1Prefix.length > 0) {
    p1Sentences.push([...p1Prefix, t('I bring relevant skills that align with your team’s needs.')]);
  }

  if (p1Sentences.length > 0) {
    paragraphs.push(joinSentences(p1Sentences));
  }

  // Paragraph 2: Experience and impact
  const p2Sentences: LetterSegment[][] = [];
  const rolePrefix: LetterSegment[] = [];
  if (has('previousJobTitle') && has('previousCompany')) {
    rolePrefix.push(t('In my role as '), f('previousJobTitle'), t(' at '), f('previousCompany'), t(', '));
  } else if (has('previousJobTitle')) {
    rolePrefix.push(t('In my role as '), f('previousJobTitle'), t(', '));
  } else if (has('previousCompany')) {
    rolePrefix.push(t('During my time at '), f('previousCompany'), t(', '));
  }

  if (has('achievement') && has('measurableOutcome')) {
    p2Sentences.push([
      ...rolePrefix,
      t('I '),
      f('achievement'),
      t(', resulting in '),
      f('measurableOutcome'),
      t('.'),
    ]);
  } else if (has('achievement')) {
    p2Sentences.push([...rolePrefix, t('I '), f('achievement'), t('.')]);
  } else if (has('measurableOutcome')) {
    p2Sentences.push([...rolePrefix, t('I delivered '), f('measurableOutcome'), t('.')]);
  }

  if (has('competency')) {
    const compLead =
      p2Sentences.length > 0
        ? 'This strengthened my ability to '
        : 'My experience has strengthened my ability to ';
    p2Sentences.push([t(compLead), f('competency'), t('.')]);
  }

  if (p2Sentences.length > 0) {
    paragraphs.push(joinSentences(p2Sentences));
  }

  // Paragraph 3: Why this company
  const p3Sentences: LetterSegment[][] = [];
  if (has('specificReason')) {
    if (has('companyName')) {
      p3Sentences.push([
        t('I am particularly drawn to '),
        f('companyName'),
        t(' because '),
        f('specificReason'),
        t('.'),
      ]);
    } else {
      p3Sentences.push([
        t('I am particularly drawn to your organization because '),
        f('specificReason'),
        t('.'),
      ]);
    }
  }
  if (has('goalOrInitiative')) {
    p3Sentences.push([
      t('I welcome the opportunity to contribute to '),
      f('goalOrInitiative'),
      t('.'),
    ]);
  }

  if (p3Sentences.length > 0) {
    paragraphs.push(joinSentences(p3Sentences));
  }

  // Paragraph 4: Closing
  paragraphs.push([
    t(
      'Thank you for considering my application. I look forward to the possibility of discussing how my background can support your team.'
    ),
  ]);

  return {
    headerName,
    headerContact,
    headerDate,
    recipientLines,
    salutation,
    paragraphs,
    closingName: has('yourName') ? [f('yourName')] : null,
  };
}

function segmentsToText(segments: LetterSegment[], data: CoverLetterData): string {
  return segments
    .map((seg) => (seg.type === 'text' ? seg.text : fieldOrPlaceholder(data, seg.key)))
    .join('');
}

export function formatPlainText(
  data: CoverLetterData,
  included: IncludedFields = createDefaultIncludedFields()
): string {
  const doc = buildLetterDocument(included);
  const blocks: string[] = [];

  const headerLines = [doc.headerName, doc.headerContact, doc.headerDate]
    .filter((line): line is LetterSegment[] => Boolean(line))
    .map((line) => segmentsToText(line, data));
  if (headerLines.length > 0) {
    blocks.push(headerLines.join('\n'));
  }

  if (doc.recipientLines.length > 0) {
    blocks.push(doc.recipientLines.map((line) => segmentsToText(line, data)).join('\n'));
  }

  blocks.push(segmentsToText(doc.salutation, data));

  for (const para of doc.paragraphs) {
    blocks.push(segmentsToText(para, data));
  }

  const closingLines = ['Sincerely,'];
  if (doc.closingName) {
    closingLines.push(segmentsToText(doc.closingName, data));
  }
  blocks.push(closingLines.join('\n'));

  return blocks.join('\n\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function segmentsToHtml(segments: LetterSegment[], data: CoverLetterData): string {
  return segments
    .map((seg) =>
      escapeHtml(seg.type === 'text' ? seg.text : fieldOrPlaceholder(data, seg.key))
    )
    .join('');
}

export function buildWordDocumentHtml(
  data: CoverLetterData,
  style: LetterStyleOptions,
  included: IncludedFields = createDefaultIncludedFields()
): string {
  const doc = buildLetterDocument(included);
  const fontFamily = FONT_CSS_MAP[style.fontFamily];
  const pageSizeCss = style.pageSize === 'a4' ? '210mm 297mm' : '8.5in 11in';

  const headerParts: string[] = [];
  if (doc.headerName) {
    headerParts.push(`    <div class="header-name">${segmentsToHtml(doc.headerName, data)}</div>`);
  }
  if (doc.headerContact) {
    headerParts.push(`    <div>${segmentsToHtml(doc.headerContact, data)}</div>`);
  }
  if (doc.headerDate) {
    headerParts.push(`    <div>${segmentsToHtml(doc.headerDate, data)}</div>`);
  }

  const headerHtml =
    headerParts.length > 0 ? `  <div class="header-block">\n${headerParts.join('\n')}\n  </div>\n` : '';

  const recipientHtml =
    doc.recipientLines.length > 0
      ? `  <div class="recipient-block">\n${doc.recipientLines
          .map((line) => `    <div>${segmentsToHtml(line, data)}</div>`)
          .join('\n')}\n  </div>\n`
      : '';

  const paragraphsHtml = doc.paragraphs
    .map((para) => `  <p>${segmentsToHtml(para, data)}</p>`)
    .join('\n\n');

  const closingNameHtml = doc.closingName
    ? `\n    <div>${segmentsToHtml(doc.closingName, data)}</div>`
    : '';

  // Word honors @page and inline CSS when saved with the Office HTML namespace.
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>Cover Letter</title>
  <style>
    @page {
      size: ${pageSizeCss};
      margin: 1in;
    }
    body {
      font-family: ${fontFamily};
      font-size: ${style.fontSizePt}pt;
      line-height: 1.45;
      color: #111111;
      margin: 0;
    }
    p {
      margin: 0 0 12pt 0;
    }
    .header-block {
      margin-bottom: 18pt;
    }
    .header-name {
      font-size: ${style.fontSizePt + 2}pt;
      font-weight: bold;
    }
    .recipient-block {
      margin-bottom: 18pt;
    }
    .closing {
      margin-top: 18pt;
    }
  </style>
</head>
<body>
${headerHtml}
${recipientHtml}
  <p>${segmentsToHtml(doc.salutation, data)}</p>

${paragraphsHtml}

  <div class="closing">
    <div>Sincerely,</div>${closingNameHtml}
  </div>
</body>
</html>`;
}

export function buildFilename(data: CoverLetterData, ext: 'pdf' | 'doc' | 'txt'): string {
  const sanitize = (str: string) =>
    str
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

  const parts = [
    sanitize(data.yourName) || 'Cover_Letter',
    'Cover_Letter',
    sanitize(data.companyName),
  ].filter(Boolean);

  // Avoid duplicating Cover_Letter when yourName is empty.
  const deduped = parts.filter((part, idx) => idx === 0 || part !== parts[idx - 1]);
  return `${deduped.join('_')}.${ext}`;
}
