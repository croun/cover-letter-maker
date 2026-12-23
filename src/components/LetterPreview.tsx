import { Fragment } from 'react';
import {
  buildLetterDocument,
  FONT_CSS_MAP,
  PLACEHOLDERS,
  type CoverLetterData,
  type CoverLetterFieldKey,
  type IncludedFields,
  type LetterSegment,
  type LetterStyleOptions,
} from '../lib/letter';

interface LetterPreviewProps {
  data: CoverLetterData;
  includedFields: IncludedFields;
  styleOptions: LetterStyleOptions;
  activeField: CoverLetterFieldKey | null;
  onSelectField: (key: CoverLetterFieldKey) => void;
}

export function LetterPreview({
  data,
  includedFields,
  styleOptions,
  activeField,
  onSelectField,
}: LetterPreviewProps) {
  const doc = buildLetterDocument(includedFields);

  const renderSlot = (key: CoverLetterFieldKey) => {
    const trimmed = data[key].trim();
    const isEmpty = trimmed.length === 0;
    const isActive = activeField === key;

    return (
      <span
        role="button"
        tabIndex={0}
        onClick={() => onSelectField(key)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectField(key);
          }
        }}
        title="Click to edit this field"
        className={[
          'letter-slot',
          isEmpty ? 'letter-slot-empty' : '',
          isActive ? 'letter-slot-active' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {isEmpty ? PLACEHOLDERS[key] : trimmed}
      </span>
    );
  };

  const renderSegments = (segments: LetterSegment[]) =>
    segments.map((seg, idx) => (
      <Fragment key={seg.type === 'field' ? `${seg.key}-${idx}` : `t-${idx}`}>
        {seg.type === 'text' ? seg.text : renderSlot(seg.key)}
      </Fragment>
    ));

  const hasHeader = Boolean(doc.headerName || doc.headerContact || doc.headerDate);

  return (
    <article
      className={`letter-sheet letter-sheet-${styleOptions.pageSize}`}
      style={{
        fontFamily: FONT_CSS_MAP[styleOptions.fontFamily],
        fontSize: `${styleOptions.fontSizePt}pt`,
      }}
      aria-label="Harvard format cover letter preview"
    >
      {hasHeader ? (
        <header className="letter-header">
          {doc.headerName ? (
            <div className="letter-name">{renderSegments(doc.headerName)}</div>
          ) : null}
          {doc.headerContact ? (
            <div className="letter-contact">{renderSegments(doc.headerContact)}</div>
          ) : null}
          {doc.headerDate ? (
            <div className="letter-date">{renderSegments(doc.headerDate)}</div>
          ) : null}
        </header>
      ) : null}

      {doc.recipientLines.length > 0 ? (
        <address className="letter-recipient">
          {doc.recipientLines.map((line, idx) => (
            <div key={idx}>{renderSegments(line)}</div>
          ))}
        </address>
      ) : null}

      <div className="letter-body">
        <p>{renderSegments(doc.salutation)}</p>
        {doc.paragraphs.map((para, idx) => (
          <p key={idx}>{renderSegments(para)}</p>
        ))}
      </div>

      <footer className="letter-closing">
        <div>Sincerely,</div>
        {doc.closingName ? <div>{renderSegments(doc.closingName)}</div> : null}
      </footer>
    </article>
  );
}
