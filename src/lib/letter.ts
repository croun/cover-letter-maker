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

export type FontOption = 'times' | 'georgia' | 'garamond';
export type PageSizeOption = 'letter' | 'a4';

export interface LetterStyleOptions {
  fontFamily: FontOption;
  fontSizePt: 10.5 | 11 | 12;
  pageSize: PageSizeOption;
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

export function getCompletionStats(data: CoverLetterData): {
  filled: number;
  total: number;
  percent: number;
  missingFields: CoverLetterFieldKey[];
} {
  const keys = Object.keys(PLACEHOLDERS) as CoverLetterFieldKey[];
  const missingFields = keys.filter((key) => data[key].trim().length === 0);
  const filled = keys.length - missingFields.length;
  const percent = Math.round((filled / keys.length) * 100);
  return { filled, total: keys.length, percent, missingFields };
}

export function formatPlainText(data: CoverLetterData): string {
  const v = (key: CoverLetterFieldKey) => fieldOrPlaceholder(data, key);

  return [
    v('yourName'),
    `${v('phone')} | ${v('email')} | ${v('yourCityState')}`,
    v('date'),
    '',
    v('hiringManager'),
    v('companyName'),
    v('companyAddress'),
    v('companyCityStateZip'),
    '',
    `Dear ${v('hiringManager')},`,
    '',
    `I am writing to apply for the ${v('jobTitle')} position at ${v('companyName')}. With ${v('yearsExperience')} years of experience in ${v('field')}, I have developed ${v('keySkill')} that aligns with your team’s needs.`,
    '',
    `In my role as ${v('previousJobTitle')} at ${v('previousCompany')}, I ${v('achievement')}, resulting in ${v('measurableOutcome')}. This strengthened my ability to ${v('competency')}.`,
    '',
    `I am particularly drawn to ${v('companyName')} because ${v('specificReason')}. I welcome the opportunity to contribute to ${v('goalOrInitiative')}.`,
    '',
    'Thank you for considering my application. I look forward to the possibility of discussing how my background can support your team.',
    '',
    'Sincerely,',
    v('yourName'),
  ].join('\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildWordDocumentHtml(
  data: CoverLetterData,
  style: LetterStyleOptions
): string {
  const v = (key: CoverLetterFieldKey) => escapeHtml(fieldOrPlaceholder(data, key));
  const fontFamily = FONT_CSS_MAP[style.fontFamily];
  const pageSizeCss = style.pageSize === 'a4' ? '210mm 297mm' : '8.5in 11in';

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
  <div class="header-block">
    <div class="header-name">${v('yourName')}</div>
    <div>${v('phone')} | ${v('email')} | ${v('yourCityState')}</div>
    <div>${v('date')}</div>
  </div>

  <div class="recipient-block">
    <div>${v('hiringManager')}</div>
    <div>${v('companyName')}</div>
    <div>${v('companyAddress')}</div>
    <div>${v('companyCityStateZip')}</div>
  </div>

  <p>Dear ${v('hiringManager')},</p>

  <p>I am writing to apply for the ${v('jobTitle')} position at ${v('companyName')}. With ${v('yearsExperience')} years of experience in ${v('field')}, I have developed ${v('keySkill')} that aligns with your team&rsquo;s needs.</p>

  <p>In my role as ${v('previousJobTitle')} at ${v('previousCompany')}, I ${v('achievement')}, resulting in ${v('measurableOutcome')}. This strengthened my ability to ${v('competency')}.</p>

  <p>I am particularly drawn to ${v('companyName')} because ${v('specificReason')}. I welcome the opportunity to contribute to ${v('goalOrInitiative')}.</p>

  <p>Thank you for considering my application. I look forward to the possibility of discussing how my background can support your team.</p>

  <div class="closing">
    <div>Sincerely,</div>
    <div>${v('yourName')}</div>
  </div>
</body>
</html>`;
}

export function buildFilename(data: CoverLetterData, ext: 'doc' | 'txt'): string {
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
