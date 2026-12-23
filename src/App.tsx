import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileDown, FileText, Printer, RotateCcw } from 'lucide-react';
import { EditorPanel } from './components/EditorPanel';
import { ImportPanel } from './components/ImportPanel';
import { LetterPreview } from './components/LetterPreview';
import { buildAutoFilledLetter } from './lib/autoFill';
import { extractClipFromHash } from './lib/bookmarklet';
import { parseJobPost, type ParsedJobPost } from './lib/jobParser';
import { downloadLetterPdf } from './lib/pdfExport';
import type { ParsedResume } from './lib/resumeParser';
import {
  buildFilename,
  buildWordDocumentHtml,
  createDefaultIncludedFields,
  createEmptyData,
  createSampleData,
  DEFAULT_STYLE,
  formatPlainText,
  getCompletionStats,
  type CoverLetterData,
  type CoverLetterFieldKey,
  type FontOption,
  type IncludedFields,
  type LetterStyleOptions,
  type PageSizeOption,
} from './lib/letter';

const STORAGE_KEY = 'harvard-cover-letter-draft-v1';
const STORAGE_INCLUDED_KEY = 'harvard-cover-letter-included-v1';

function loadInitialIncludedFields(): IncludedFields {
  try {
    const saved = localStorage.getItem(STORAGE_INCLUDED_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<IncludedFields>;
      return { ...createDefaultIncludedFields(), ...parsed };
    }
  } catch {
    // Ignore storage read errors in restricted browser contexts.
  }
  return createDefaultIncludedFields();
}

function loadInitialData(): CoverLetterData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<CoverLetterData>;
      return { ...createEmptyData(), ...parsed };
    }
  } catch {
    // Ignore storage read errors in restricted browser contexts.
  }
  return createEmptyData();
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function App() {
  const [data, setData] = useState<CoverLetterData>(loadInitialData);
  const [includedFields, setIncludedFields] = useState<IncludedFields>(loadInitialIncludedFields);
  const [styleOptions, setStyleOptions] = useState<LetterStyleOptions>(DEFAULT_STYLE);
  const [activeField, setActiveField] = useState<CoverLetterFieldKey | null>(null);
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [parsedJob, setParsedJob] = useState<ParsedJobPost | null>(null);
  const [parsedResume, setParsedResume] = useState<ParsedResume | null>(null);
  const [lastFilledCount, setLastFilledCount] = useState<number | null>(null);
  const [matchedSkills, setMatchedSkills] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      localStorage.setItem(STORAGE_INCLUDED_KEY, JSON.stringify(includedFields));
    } catch {
      // Ignore storage quota or private-mode write errors.
    }
  }, [data, includedFields]);

  useEffect(() => {
    const consumeClipHash = () => {
      const clipped = extractClipFromHash(window.location.hash);
      if (!clipped) return;
      const parsed = parseJobPost(clipped);
      setParsedJob(parsed);
      setData((prev) => {
        const result = buildAutoFilledLetter(parsed, parsedResume, prev);
        setLastFilledCount(result.filledKeys.length);
        setMatchedSkills(result.matchedSkills);
        return result.data;
      });
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    };

    consumeClipHash();
    window.addEventListener('hashchange', consumeClipHash);
    return () => window.removeEventListener('hashchange', consumeClipHash);
  }, [parsedResume]);

  const stats = useMemo(() => getCompletionStats(data, includedFields), [data, includedFields]);

  const handleFieldChange = (key: CoverLetterFieldKey, value: string) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleField = (key: CoverLetterFieldKey) => {
    setIncludedFields((prev) => {
      const nextValue = !prev[key];
      if (!nextValue && activeField === key) {
        setActiveField(null);
      }
      return { ...prev, [key]: nextValue };
    });
  };

  const applySources = (job: ParsedJobPost | null, resume: ParsedResume | null) => {
    if (!job && !resume) {
      setLastFilledCount(null);
      setMatchedSkills([]);
      return;
    }
    setData((prev) => {
      const result = buildAutoFilledLetter(job, resume, prev);
      setLastFilledCount(result.filledKeys.length);
      setMatchedSkills(result.matchedSkills);
      return result.data;
    });
  };

  const handleJobParsed = (job: ParsedJobPost | null) => {
    setParsedJob(job);
    applySources(job, parsedResume);
  };

  const handleResumeParsed = (resume: ParsedResume | null) => {
    setParsedResume(resume);
    applySources(parsedJob, resume);
  };

  const handleClear = () => {
    setData(createEmptyData());
    setIncludedFields(createDefaultIncludedFields());
    setParsedJob(null);
    setParsedResume(null);
    setLastFilledCount(null);
    setMatchedSkills([]);
  };

  const handleLoadSample = () => {
    setData(createSampleData());
    setIncludedFields(createDefaultIncludedFields());
  };

  const handleSelectPreviewField = (key: CoverLetterFieldKey) => {
    setMobileTab('edit');
    setActiveField(key);
    requestAnimationFrame(() => {
      const el = document.getElementById(`field-${key}`);
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handleCopyText = async () => {
    const text = formatPlainText(data, includedFields);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      triggerDownload(text, buildFilename(data, 'txt'), 'text/plain;charset=utf-8');
    }
  };

  const handleDownloadWord = () => {
    const html = buildWordDocumentHtml(data, styleOptions, includedFields);
    triggerDownload(html, buildFilename(data, 'doc'), 'application/msword;charset=utf-8');
  };

  const handleDownloadText = () => {
    const text = formatPlainText(data, includedFields);
    triggerDownload(text, buildFilename(data, 'txt'), 'text/plain;charset=utf-8');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSavePdf = async () => {
    setIsExportingPdf(true);
    try {
      await downloadLetterPdf(data, styleOptions, includedFields);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <div className="topbar-left">
          <h1 className="app-title">Cover Letter Maker</h1>
          <div className="completion-meter" aria-label={`Completed ${stats.filled} of ${stats.total} fields`}>
            <span className="completion-text">
              {stats.filled} of {stats.total} fields
            </span>
            <div className="completion-track">
              <div
                className="completion-fill"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleLoadSample}
          >
            Load sample
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleClear}
            title="Clear all fields"
          >
            <RotateCcw size={15} />
            <span>Clear</span>
          </button>

          <div className="topbar-divider" aria-hidden="true" />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleCopyText}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            <span>{copied ? 'Copied' : 'Copy text'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleDownloadWord}
          >
            <Download size={15} />
            <span>Word (.doc)</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handlePrint}
            title="Open browser print dialog"
          >
            <Printer size={15} />
            <span>Print</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSavePdf()}
            disabled={isExportingPdf}
            title="Download cover letter as a PDF file"
          >
            <FileDown size={15} />
            <span>{isExportingPdf ? 'Saving…' : 'Save as PDF'}</span>
          </button>
        </div>
      </header>

      <div className="mobile-switcher no-print" role="tablist" aria-label="Workspace view">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'edit'}
          className={`mobile-tab ${mobileTab === 'edit' ? 'mobile-tab-active' : ''}`}
          onClick={() => setMobileTab('edit')}
        >
          Editor
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'preview'}
          className={`mobile-tab ${mobileTab === 'preview' ? 'mobile-tab-active' : ''}`}
          onClick={() => setMobileTab('preview')}
        >
          Preview
        </button>
      </div>

      <main className="workspace">
        <aside
          className={`editor-pane no-print ${
            mobileTab === 'preview' ? 'mobile-hidden' : ''
          }`}
        >
          <ImportPanel
            parsedJob={parsedJob}
            parsedResume={parsedResume}
            lastFilledCount={lastFilledCount}
            matchedSkills={matchedSkills}
            onJobParsed={handleJobParsed}
            onResumeParsed={handleResumeParsed}
            onReapply={() => applySources(parsedJob, parsedResume)}
          />
          <EditorPanel
            data={data}
            includedFields={includedFields}
            onChange={handleFieldChange}
            onToggleField={handleToggleField}
            onFocusField={setActiveField}
          />
        </aside>

        <section
          className={`preview-pane ${mobileTab === 'edit' ? 'mobile-hidden' : ''}`}
        >
          <div className="preview-toolbar no-print">
            <div className="toolbar-controls">
              <label className="toolbar-control" htmlFor="style-font">
                <span>Font</span>
                <select
                  id="style-font"
                  name="fontFamily"
                  value={styleOptions.fontFamily}
                  onChange={(e) =>
                    setStyleOptions((prev) => ({
                      ...prev,
                      fontFamily: e.target.value as FontOption,
                    }))
                  }
                >
                  <option value="times">Times New Roman</option>
                  <option value="georgia">Georgia</option>
                  <option value="garamond">EB Garamond</option>
                </select>
              </label>

              <label className="toolbar-control" htmlFor="style-size">
                <span>Size</span>
                <select
                  id="style-size"
                  name="fontSizePt"
                  value={styleOptions.fontSizePt}
                  onChange={(e) =>
                    setStyleOptions((prev) => ({
                      ...prev,
                      fontSizePt: Number(e.target.value) as 10.5 | 11 | 12,
                    }))
                  }
                >
                  <option value={10.5}>10.5 pt</option>
                  <option value={11}>11 pt</option>
                  <option value={12}>12 pt</option>
                </select>
              </label>

              <label className="toolbar-control" htmlFor="style-paper">
                <span>Paper</span>
                <select
                  id="style-paper"
                  name="pageSize"
                  value={styleOptions.pageSize}
                  onChange={(e) =>
                    setStyleOptions((prev) => ({
                      ...prev,
                      pageSize: e.target.value as PageSizeOption,
                    }))
                  }
                >
                  <option value="letter">US Letter</option>
                  <option value="a4">A4</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-compact"
              onClick={handleDownloadText}
              title="Download plain text"
            >
              <FileText size={14} />
              <span>.txt</span>
            </button>
          </div>

          <div className="preview-stage">
            <LetterPreview
              data={data}
              includedFields={includedFields}
              styleOptions={styleOptions}
              activeField={activeField}
              onSelectField={handleSelectPreviewField}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
