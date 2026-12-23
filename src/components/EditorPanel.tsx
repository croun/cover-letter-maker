import type { CoverLetterData, CoverLetterFieldKey, IncludedFields } from '../lib/letter';

interface EditorPanelProps {
  data: CoverLetterData;
  includedFields: IncludedFields;
  onChange: (key: CoverLetterFieldKey, value: string) => void;
  onToggleField: (key: CoverLetterFieldKey) => void;
  onFocusField: (key: CoverLetterFieldKey | null) => void;
}

interface FieldSpec {
  key: CoverLetterFieldKey;
  label: string;
  placeholder: string;
  multiline?: boolean;
  fullWidth?: boolean;
  hint?: string;
}

interface SectionSpec {
  title: string;
  fields: FieldSpec[];
}

const SECTIONS: SectionSpec[] = [
  {
    title: 'Your details',
    fields: [
      { key: 'yourName', label: 'Full name', placeholder: 'Jordan Lee', fullWidth: true },
      { key: 'phone', label: 'Phone number', placeholder: '(617) 555-0194' },
      { key: 'email', label: 'Email address', placeholder: 'jordan.lee@example.com' },
      { key: 'yourCityState', label: 'City, State', placeholder: 'Cambridge, MA' },
      { key: 'date', label: 'Date', placeholder: 'December 20, 2026' },
    ],
  },
  {
    title: 'Recipient',
    fields: [
      {
        key: 'hiringManager',
        label: 'Hiring manager’s name',
        placeholder: 'Elena Alvarez',
        hint: 'Uncheck to default to "Dear Hiring Manager,".',
      },
      { key: 'companyName', label: 'Company name', placeholder: 'Northstar Analytics' },
      {
        key: 'companyAddress',
        label: 'Company street address',
        placeholder: '200 Clarendon Street, Suite 1400',
        fullWidth: true,
      },
      {
        key: 'companyCityStateZip',
        label: 'City, State ZIP code',
        placeholder: 'Boston, MA 02116',
        fullWidth: true,
      },
    ],
  },
  {
    title: 'Opening paragraph',
    fields: [
      { key: 'jobTitle', label: 'Target job title', placeholder: 'Senior Product Analyst' },
      { key: 'yearsExperience', label: 'Years of experience', placeholder: 'five' },
      {
        key: 'field',
        label: 'Field or industry',
        placeholder: 'product analytics and financial technology',
        fullWidth: true,
      },
      {
        key: 'keySkill',
        label: 'Key skill',
        placeholder: 'experimentation design and SQL modeling',
        fullWidth: true,
      },
    ],
  },
  {
    title: 'Experience and impact',
    fields: [
      { key: 'previousJobTitle', label: 'Previous job title', placeholder: 'Product Analyst' },
      { key: 'previousCompany', label: 'Previous company', placeholder: 'Harborview Commerce' },
      {
        key: 'achievement',
        label: 'Responsibility or achievement',
        placeholder: 'redesigned the checkout funnel attribution pipeline and ran 14 pricing experiments',
        hint: 'Follows "I ..." so start with a past-tense verb.',
        multiline: true,
        fullWidth: true,
      },
      {
        key: 'measurableOutcome',
        label: 'Measurable outcome',
        placeholder: 'an 18% lift in trial-to-paid conversion',
        hint: 'Follows "resulting in ..."',
        multiline: true,
        fullWidth: true,
      },
      {
        key: 'competency',
        label: 'Relevant competency',
        placeholder: 'translate ambiguous business questions into measurable product decisions',
        hint: 'Follows "This strengthened my ability to ..."',
        fullWidth: true,
      },
    ],
  },
  {
    title: 'Why this company',
    fields: [
      {
        key: 'specificReason',
        label: 'Specific reason you are drawn to the company',
        placeholder: 'its focus on transparent forecasting tools for mid-market operations teams',
        hint: 'Follows "because ..."',
        multiline: true,
        fullWidth: true,
      },
      {
        key: 'goalOrInitiative',
        label: 'Goal or initiative you want to support',
        placeholder: 'the upcoming self-serve reporting launch this year',
        hint: 'Follows "contribute to ..."',
        fullWidth: true,
      },
    ],
  },
];

export function EditorPanel({
  data,
  includedFields,
  onChange,
  onToggleField,
  onFocusField,
}: EditorPanelProps) {
  return (
    <div className="editor-panel">
      {SECTIONS.map((section) => (
        <section key={section.title} className="editor-section">
          <h2 className="section-title">{section.title}</h2>
          <div className="field-grid">
            {section.fields.map((field) => {
              const id = `field-${field.key}`;
              const toggleId = `toggle-${field.key}`;
              const isIncluded = includedFields[field.key];
              return (
                <div
                  key={field.key}
                  className={[
                    'field-group',
                    field.fullWidth ? 'field-full' : '',
                    !isIncluded ? 'field-group-excluded' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className="field-header">
                    <input
                      id={toggleId}
                      name={toggleId}
                      type="checkbox"
                      className="field-circle-checkbox"
                      checked={isIncluded}
                      onChange={() => onToggleField(field.key)}
                      aria-label={`Include ${field.label} in cover letter`}
                      title={
                        isIncluded
                          ? `Remove "${field.label}" from cover letter`
                          : `Include "${field.label}" in cover letter`
                      }
                    />
                    <label htmlFor={id} className="field-label">
                      {field.label}
                    </label>
                  </div>
                  {field.multiline ? (
                    <textarea
                      id={id}
                      rows={2}
                      className="field-input field-textarea"
                      value={data[field.key]}
                      placeholder={isIncluded ? field.placeholder : 'Omitted from letter'}
                      disabled={!isIncluded}
                      onChange={(e) => onChange(field.key, e.target.value)}
                      onFocus={() => onFocusField(field.key)}
                      onBlur={() => onFocusField(null)}
                    />
                  ) : (
                    <input
                      id={id}
                      type="text"
                      className="field-input"
                      value={data[field.key]}
                      placeholder={isIncluded ? field.placeholder : 'Omitted from letter'}
                      disabled={!isIncluded}
                      onChange={(e) => onChange(field.key, e.target.value)}
                      onFocus={() => onFocusField(field.key)}
                      onBlur={() => onFocusField(null)}
                    />
                  )}
                  {field.hint && isIncluded ? <p className="field-hint">{field.hint}</p> : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
