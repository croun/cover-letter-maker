# Cover Letter Maker

A browser-based cover letter editor built around the classic Harvard cover letter format, with automatic field filling from job postings and uploaded resumes.

## Features

- **Job post scanner**: Fetches public ATS APIs (Greenhouse, Lever, Ashby, SmartRecruiters) and parses HTML with Cheerio DOM selectors, JSON-LD, and `__NEXT_DATA__`, plus a 1-click desktop **Browser clipper** bookmarklet and **Paste text** mode for protected sites (JobStreet, LinkedIn, Indeed).
- **Resume / CV uploader**: Parses PDF, DOCX, and TXT resumes locally in the browser and cross-matches skills and achievements against the scanned job post.
- **Live paper preview**: Click-to-edit field highlighting with controls for serif font family, font size, and US Letter or A4 paper.
- **Export options**: Save as PDF via browser print (with 1-inch margins), Word (`.doc`), plain text (`.txt`), or clipboard copy.
- **Draft persistence**: Automatically saves edits to `localStorage`.

## Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run typecheck
npm test
npm run build
```
