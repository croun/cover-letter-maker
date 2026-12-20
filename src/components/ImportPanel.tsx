import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, CheckCircle2, FileUp, Globe, Loader2, RefreshCw, X } from 'lucide-react';
import { buildJobClipperBookmarklet } from '../lib/bookmarklet';
import {
  parseJobPost,
  type ExtractionMethod,
  type ParsedJobPost,
  type ScrapedJobInput,
} from '../lib/jobParser';

const METHOD_LABELS: Record<ExtractionMethod, string> = {
  'ats-api': 'Public ATS API',
  'json-ld': 'JSON-LD schema',
  'next-data': 'Page data',
  'cheerio-dom': 'DOM scraper',
  bookmarklet: 'Browser clipper',
  'pasted-text': 'Pasted text',
};

function detectPhoneDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android.+Mobile|iPhone|iPod|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
    ua
  );
  const coarseSmallScreen =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
  return mobileUa || coarseSmallScreen;
}
import { extractTextFromResumeFile, parseResumeText, type ParsedResume } from '../lib/resumeParser';

interface ImportPanelProps {
  parsedJob: ParsedJobPost | null;
  parsedResume: ParsedResume | null;
  lastFilledCount: number | null;
  matchedSkills: string[];
  onJobParsed: (job: ParsedJobPost | null) => void;
  onResumeParsed: (resume: ParsedResume | null) => void;
  onReapply: () => void;
}

export function ImportPanel({
  parsedJob,
  parsedResume,
  lastFilledCount,
  matchedSkills,
  onJobParsed,
  onResumeParsed,
  onReapply,
}: ImportPanelProps) {
  const [jobUrl, setJobUrl] = useState('');
  const [pasteMode, setPasteMode] = useState(false);
  const [isPhone, setIsPhone] = useState<boolean>(detectPhoneDevice);
  const [clipperOpen, setClipperOpen] = useState(false);
  const [clipperClicked, setClipperClicked] = useState(false);
  const [pastedJobText, setPastedJobText] = useState('');
  const [isScanningJob, setIsScanningJob] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);

  const [isParsingResume, setIsParsingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bookmarkletLinkRef = useRef<HTMLAnchorElement | null>(null);

  const bookmarkletCode = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
    return buildJobClipperBookmarklet(origin);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(pointer: coarse) and (max-width: 900px)');
    const handleChange = () => {
      const mobile = detectPhoneDevice();
      setIsPhone(mobile);
      if (mobile) setClipperOpen(false);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    // Assign javascript: URL imperatively so React does not emit a protocol warning.
    if (bookmarkletLinkRef.current) {
      bookmarkletLinkRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [bookmarkletCode, clipperOpen]);

  const handleClipperClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setClipperClicked(true);
    // Copy the bookmarklet silently as a fallback if the user prefers pasting it into a bookmark.
    void navigator.clipboard?.writeText(bookmarkletCode).catch(() => {});
  };

  const handleScanUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = jobUrl.trim();
    if (!trimmed) {
      setJobError('Paste a job posting URL to scan.');
      return;
    }

    setJobError(null);
    setIsScanningJob(true);

    try {
      const response = await fetch('/api/scrape-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });

      const payload = (await response.json()) as ScrapedJobInput & { error?: string };

      if (!response.ok) {
        setJobError(payload.error || 'Could not scan that job URL.');
        setPasteMode(true);
        if (!isPhone) {
          setClipperOpen(true);
        }
        return;
      }

      const parsed = parseJobPost(payload);
      onJobParsed(parsed);
    } catch {
      setJobError('Could not reach the job scraper. Paste the job text below instead.');
      setPasteMode(true);
    } finally {
      setIsScanningJob(false);
    }
  };

  const handleScanPastedText = () => {
    const trimmed = pastedJobText.trim();
    if (trimmed.length < 30) {
      setJobError('Paste the full job posting text (at least a few lines) to extract fields.');
      return;
    }

    setJobError(null);
    const parsed = parseJobPost({
      url: jobUrl.trim() || undefined,
      extractionMethod: 'pasted-text',
      text: trimmed,
    });
    onJobParsed(parsed);
    setPasteMode(false);
  };

  const processResumeFile = async (file: File) => {
    setResumeError(null);
    setIsParsingResume(true);

    try {
      const text = await extractTextFromResumeFile(file);
      if (!text.trim()) {
        setResumeError(
          'No selectable text found in that file. If it is a scanned PDF image, export it as text or DOCX.'
        );
        return;
      }
      const parsed = parseResumeText(text, file.name);
      onResumeParsed(parsed);
    } catch (err) {
      setResumeError(
        err instanceof Error ? err.message : 'Could not read that resume file.'
      );
    } finally {
      setIsParsingResume(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processResumeFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processResumeFile(file);
    }
  };

  const hasSource = Boolean(parsedJob || parsedResume);

  return (
    <section className="import-section" aria-label="Auto-fill from job post and resume">
      <div className="import-header">
        <h2 className="section-title">Auto-fill from job post &amp; resume</h2>
        {hasSource ? (
          <button
            type="button"
            className="btn btn-ghost btn-compact"
            onClick={onReapply}
            title="Re-fill fields from loaded job post and resume"
          >
            <RefreshCw size={13} />
            <span>Re-apply</span>
          </button>
        ) : null}
      </div>

      {/* Step 1: Job Post Scraper */}
      <div className="import-block">
        <div className="import-block-head">
          <label htmlFor={pasteMode ? 'job-paste-input' : 'job-url-input'} className="field-label">
            {pasteMode ? 'Job posting text' : 'Job posting URL'}
          </label>
          <div className="import-head-links">
            {!isPhone ? (
              <button
                type="button"
                className="link-btn"
                onClick={() => setClipperOpen((prev) => !prev)}
              >
                {clipperOpen ? 'Hide clipper' : 'Browser clipper'}
              </button>
            ) : null}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setPasteMode((prev) => !prev);
                setJobError(null);
              }}
            >
              {pasteMode ? 'Use URL' : 'Paste text'}
            </button>
          </div>
        </div>

        {!pasteMode ? (
          <form className="url-row" onSubmit={handleScanUrl}>
            <input
              id="job-url-input"
              name="jobUrl"
              type="url"
              className="field-input"
              placeholder="https://boards.greenhouse.io/company/jobs/12345"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              disabled={isScanningJob}
            />
            <button
              type="submit"
              className="btn btn-secondary url-scan-btn"
              disabled={isScanningJob}
            >
              {isScanningJob ? <Loader2 size={14} className="spin" /> : <Globe size={14} />}
              <span>{isScanningJob ? 'Scanning' : 'Scan'}</span>
            </button>
          </form>
        ) : (
          <div className="paste-box">
            <textarea
              id="job-paste-input"
              name="jobText"
              rows={4}
              className="field-input field-textarea"
              placeholder="Paste the job posting title, company, location, about section, and responsibilities..."
              value={pastedJobText}
              onChange={(e) => setPastedJobText(e.target.value)}
            />
            <div className="paste-actions">
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={handleScanPastedText}
              >
                Scan job text
              </button>
            </div>
          </div>
        )}

        {jobError ? <p className="import-error" role="alert">{jobError}</p> : null}

        {!isPhone && clipperOpen ? (
          <div className="clipper-box">
            <p className="clipper-text">
              Works on JobStreet, LinkedIn, Indeed, and any job page open in your browser.
            </p>
            <div className="clipper-actions">
              <a
                ref={bookmarkletLinkRef}
                className="btn btn-primary btn-compact clipper-drag"
                onClick={handleClipperClick}
                title='Drag the "Clip Job Post" button towards your bookmark bar'
              >
                <Bookmark size={13} />
                <span>Clip Job Post</span>
              </a>
              <span className="clipper-hint">
                Drag the &ldquo;Clip Job Post&rdquo; button towards your bookmark bar
              </span>
            </div>
            {clipperClicked ? (
              <ol className="clipper-steps" aria-live="polite">
                <li>
                  Show your bookmarks bar (<code>Ctrl+Shift+B</code> on Windows,{' '}
                  <code>Cmd+Shift+B</code> on Mac).
                </li>
                <li>
                  <strong>Drag</strong> the <strong>Clip Job Post</strong> button above onto your
                  bookmarks bar (browsers do not allow websites to add bookmarks automatically).
                </li>
                <li>
                  Open any job posting and click <strong>Clip Job Post</strong> in your bookmarks
                  bar to auto-fill your cover letter.
                </li>
              </ol>
            ) : null}
          </div>
        ) : null}

        {parsedJob ? (
          <div className="source-pill">
            <CheckCircle2 size={14} className="source-icon" />
            <div className="source-meta">
              <span className="source-primary">
                {[parsedJob.jobTitle, parsedJob.companyName].filter(Boolean).join(' at ') ||
                  'Job post scanned'}
              </span>
              <span className="source-secondary">
                {[
                  METHOD_LABELS[parsedJob.extractionMethod],
                  parsedJob.requiredSkills.length > 0
                    ? `${parsedJob.requiredSkills.length} skills detected`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' — ')}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onJobParsed(null)}
              aria-label="Remove scanned job post"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}
      </div>

      {/* Step 2: Resume / CV Uploader */}
      <div className="import-block">
        <label htmlFor="resume-file-input" className="field-label">
          Resume / CV
        </label>

        <div
          className={`dropzone ${isDragging ? 'dropzone-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <input
            ref={fileInputRef}
            id="resume-file-input"
            name="resumeFile"
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="sr-only"
            onChange={handleFileChange}
          />
          {isParsingResume ? (
            <Loader2 size={16} className="spin dropzone-icon" />
          ) : (
            <FileUp size={16} className="dropzone-icon" />
          )}
          <div className="dropzone-copy">
            <span className="dropzone-title">
              {isParsingResume ? 'Reading resume…' : 'Upload PDF, DOCX, or TXT'}
            </span>
            <span className="dropzone-sub">
              Parsed locally in your browser
            </span>
          </div>
        </div>

        {resumeError ? <p className="import-error" role="alert">{resumeError}</p> : null}

        {parsedResume ? (
          <div className="source-pill">
            <CheckCircle2 size={14} className="source-icon" />
            <div className="source-meta">
              <span className="source-primary">{parsedResume.fileName}</span>
              <span className="source-secondary">
                {[
                  parsedResume.yourName,
                  parsedResume.skills.length > 0 ? `${parsedResume.skills.length} skills` : '',
                ]
                  .filter(Boolean)
                  .join(' — ') || 'Resume parsed'}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onResumeParsed(null)}
              aria-label="Remove uploaded resume"
            >
              <X size={14} />
            </button>
          </div>
        ) : null}
      </div>

      {lastFilledCount !== null && hasSource ? (
        <p className="import-summary" aria-live="polite">
          Auto-filled {lastFilledCount} fields
          {matchedSkills.length > 0
            ? ` (matched: ${matchedSkills.slice(0, 3).join(', ')})`
            : ''}
          . Review and refine any field below.
        </p>
      ) : null}
    </section>
  );
}
