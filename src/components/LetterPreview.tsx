import {
  FONT_CSS_MAP,
  PLACEHOLDERS,
  type CoverLetterData,
  type CoverLetterFieldKey,
  type LetterStyleOptions,
} from '../lib/letter';

interface LetterPreviewProps {
  data: CoverLetterData;
  styleOptions: LetterStyleOptions;
  activeField: CoverLetterFieldKey | null;
  onSelectField: (key: CoverLetterFieldKey) => void;
}

export function LetterPreview({
  data,
  styleOptions,
  activeField,
  onSelectField,
}: LetterPreviewProps) {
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

  return (
    <article
      className={`letter-sheet letter-sheet-${styleOptions.pageSize}`}
      style={{
        fontFamily: FONT_CSS_MAP[styleOptions.fontFamily],
        fontSize: `${styleOptions.fontSizePt}pt`,
      }}
      aria-label="Harvard format cover letter preview"
    >
      <header className="letter-header">
        <div className="letter-name">{renderSlot('yourName')}</div>
        <div className="letter-contact">
          {renderSlot('phone')} | {renderSlot('email')} | {renderSlot('yourCityState')}
        </div>
        <div className="letter-date">{renderSlot('date')}</div>
      </header>

      <address className="letter-recipient">
        <div>{renderSlot('hiringManager')}</div>
        <div>{renderSlot('companyName')}</div>
        <div>{renderSlot('companyAddress')}</div>
        <div>{renderSlot('companyCityStateZip')}</div>
      </address>

      <div className="letter-body">
        <p>Dear {renderSlot('hiringManager')},</p>

        <p>
          I am writing to apply for the {renderSlot('jobTitle')} position at{' '}
          {renderSlot('companyName')}. With {renderSlot('yearsExperience')} years of
          experience in {renderSlot('field')}, I have developed {renderSlot('keySkill')}{' '}
          that aligns with your team’s needs.
        </p>

        <p>
          In my role as {renderSlot('previousJobTitle')} at {renderSlot('previousCompany')},
          I {renderSlot('achievement')}, resulting in {renderSlot('measurableOutcome')}.
          This strengthened my ability to {renderSlot('competency')}.
        </p>

        <p>
          I am particularly drawn to {renderSlot('companyName')} because{' '}
          {renderSlot('specificReason')}. I welcome the opportunity to contribute to{' '}
          {renderSlot('goalOrInitiative')}.
        </p>

        <p>
          Thank you for considering my application. I look forward to the possibility of
          discussing how my background can support your team.
        </p>
      </div>

      <footer className="letter-closing">
        <div>Sincerely,</div>
        <div>{renderSlot('yourName')}</div>
      </footer>
    </article>
  );
}
