import { describe, expect, it } from 'vitest';
import {
  buildFilename,
  buildWordDocumentHtml,
  createEmptyData,
  createSampleData,
  DEFAULT_STYLE,
  formatPlainText,
  getCompletionStats,
} from './letter';

describe('Harvard cover letter formatter', () => {
  const fixedDate = new Date(2026, 11, 20);

  it('formats the exact Harvard structure with placeholders when empty', () => {
    const empty = createEmptyData(fixedDate);
    empty.date = '';
    const text = formatPlainText(empty);

    expect(text).toBe(
      [
        '[Your Name]',
        '[Phone Number] | [Email Address] | [City, State]',
        '[Date]',
        '',
        '[Hiring Manager’s Name]',
        '[Company Name]',
        '[Company Address]',
        '[City, State ZIP Code]',
        '',
        'Dear [Hiring Manager’s Name],',
        '',
        'I am writing to apply for the [Job Title] position at [Company Name]. With [number] years of experience in [field], I have developed [key skill] that aligns with your team’s needs.',
        '',
        'In my role as [Job Title] at [Previous Company], I [describe a relevant responsibility or achievement], resulting in [measurable outcome]. This strengthened my ability to [relevant competency].',
        '',
        'I am particularly drawn to [Company Name] because [specific reason]. I welcome the opportunity to contribute to [goal or initiative].',
        '',
        'Thank you for considering my application. I look forward to the possibility of discussing how my background can support your team.',
        '',
        'Sincerely,',
        '[Your Name]',
      ].join('\n')
    );
  });

  it('populates all fields cleanly when sample data is provided', () => {
    const sample = createSampleData(fixedDate);
    const text = formatPlainText(sample);

    expect(text).toContain('Jordan Lee');
    expect(text).toContain('December 20, 2026');
    expect(text).toContain('Dear Elena Alvarez,');
    expect(text).toContain('Senior Product Analyst position at Northstar Analytics');
    expect(text).not.toContain('[');
  });

  it('tracks completion stats accurately', () => {
    const empty = createEmptyData(fixedDate);
    expect(getCompletionStats(empty)).toMatchObject({
      filled: 1,
      total: 20,
      percent: 5,
    });

    const sample = createSampleData(fixedDate);
    expect(getCompletionStats(sample)).toEqual({
      filled: 20,
      total: 20,
      percent: 100,
      missingFields: [],
    });
  });

  it('escapes HTML special characters in Word document export', () => {
    const data = createSampleData(fixedDate);
    data.companyName = 'Smith & <Sons> "Holdings"';
    const html = buildWordDocumentHtml(data, DEFAULT_STYLE);

    expect(html).toContain('Smith &amp; &lt;Sons&gt; &quot;Holdings&quot;');
    expect(html).not.toContain('<Sons>');
  });

  it('builds safe filenames with and without user details', () => {
    const sample = createSampleData(fixedDate);
    expect(buildFilename(sample, 'doc')).toBe(
      'Jordan_Lee_Cover_Letter_Northstar_Analytics.doc'
    );

    const empty = createEmptyData(fixedDate);
    expect(buildFilename(empty, 'txt')).toBe('Cover_Letter.txt');
  });
});
