export const SKILL_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'TypeScript', pattern: /\btypescript\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b/i },
  { label: 'React', pattern: /\breact(?:\.js|js)?\b/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b/i },
  { label: 'Python', pattern: /\bpython\b/i },
  { label: 'SQL modeling', pattern: /\bsql\b/i },
  { label: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { label: 'GraphQL', pattern: /\bgraphql\b/i },
  { label: 'REST APIs', pattern: /\brest(?:ful)?\s+apis?\b/i },
  { label: 'AWS', pattern: /\b(?:aws|amazon web services)\b/i },
  { label: 'Google Cloud', pattern: /\b(?:gcp|google cloud)\b/i },
  { label: 'Azure', pattern: /\bazure\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'Kubernetes', pattern: /\bkubernetes\b/i },
  { label: 'Terraform', pattern: /\bterraform\b/i },
  { label: 'CI/CD', pattern: /\bci\/cd\b/i },
  { label: 'Java', pattern: /\bjava\b(?!script)/i },
  { label: 'Go', pattern: /\bgolang\b|\bgo\s+(?:services|backend|microservices)\b/i },
  { label: 'Rust', pattern: /\brust\b/i },
  { label: 'C++', pattern: /\bc\+\+\b/i },
  { label: 'C#', pattern: /\bc#\b/i },
  { label: 'machine learning', pattern: /\bmachine learning\b/i },
  { label: 'data pipelines', pattern: /\b(?:data pipelines?|etl|elt|airflow|dbt)\b/i },
  { label: 'data visualization', pattern: /\b(?:tableau|power\s*bi|looker|data visualization)\b/i },
  { label: 'experimentation design', pattern: /\b(?:a\/b testing|experimentation)\b/i },
  { label: 'statistical analysis', pattern: /\b(?:statistical analysis|statistics|r programming)\b/i },
  { label: 'product strategy', pattern: /\bproduct strategy\b/i },
  { label: 'roadmapping', pattern: /\b(?:roadmap(?:ping)?|product roadmap)\b/i },
  { label: 'user research', pattern: /\buser research\b/i },
  { label: 'UX design', pattern: /\b(?:ux design|ui\/ux|figma|prototyping)\b/i },
  { label: 'design systems', pattern: /\bdesign systems?\b/i },
  { label: 'financial modeling', pattern: /\bfinancial modeling\b/i },
  { label: 'forecasting', pattern: /\bforecasting\b/i },
  { label: 'stakeholder management', pattern: /\bstakeholder management\b/i },
  { label: 'cross-functional leadership', pattern: /\bcross-functional\b/i },
  { label: 'project management', pattern: /\b(?:project management|agile|scrum)\b/i },
  { label: 'growth marketing', pattern: /\b(?:growth marketing|seo|sem|lifecycle marketing)\b/i },
  { label: 'CRM operations', pattern: /\b(?:salesforce|hubspot|crm)\b/i },
  { label: 'enterprise sales', pattern: /\b(?:enterprise sales|account executive|pipeline management)\b/i },
  { label: 'customer success', pattern: /\bcustomer success\b/i },
  { label: 'security engineering', pattern: /\b(?:cybersecurity|security engineering|appsec)\b/i },
  { label: 'distributed systems', pattern: /\bdistributed systems?\b/i },
  { label: 'system architecture', pattern: /\b(?:system architecture|microservices)\b/i },
  { label: 'automated testing', pattern: /\b(?:playwright|cypress|vitest|jest|automated testing)\b/i },
];

export const DOMAIN_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'software engineering', pattern: /\b(?:software engineer|full[- ]?stack|backend|frontend|web application)\b/i },
  { label: 'product analytics', pattern: /\b(?:product analy|analytics engineer|business intelligence|bi analyst)\b/i },
  { label: 'data science and machine learning', pattern: /\b(?:data scien|machine learning|ai engineer|ml engineer)\b/i },
  { label: 'data engineering', pattern: /\b(?:data engineer|data platform|analytics pipeline)\b/i },
  { label: 'product management', pattern: /\b(?:product manager|product management|product owner)\b/i },
  { label: 'product design', pattern: /\b(?:product design|ux designer|ui\/ux|interaction design)\b/i },
  { label: 'financial technology', pattern: /\b(?:fintech|financial technology|payments|banking)\b/i },
  { label: 'healthcare technology', pattern: /\b(?:healthtech|healthcare|clinical|biotech)\b/i },
  { label: 'cloud infrastructure', pattern: /\b(?:devops|site reliability|sre|cloud infrastructure|platform engineer)\b/i },
  { label: 'cybersecurity', pattern: /\b(?:security engineer|cybersecurity|infosec)\b/i },
  { label: 'growth and digital marketing', pattern: /\b(?:marketing|demand generation|growth|brand strategy)\b/i },
  { label: 'enterprise sales and partnerships', pattern: /\b(?:account executive|sales|business development|partnerships)\b/i },
  { label: 'operations and strategy', pattern: /\b(?:operations|business operations|strategy|supply chain)\b/i },
  { label: 'finance and accounting', pattern: /\b(?:financial analyst|fp&a|accounting|corporate finance)\b/i },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'will', 'have', 'are', 'our',
  'you', 'who', 'can', 'all', 'about', 'into', 'more', 'work', 'working', 'team', 'teams',
  'role', 'position', 'company', 'experience', 'years', 'strong', 'ability', 'skills',
  'using', 'across', 'through', 'their', 'they', 'been', 'being', 'also', 'such', 'other',
  'including', 'within', 'based', 'build', 'building', 'help', 'new', 'high', 'best',
]);

export function extractMatchedSkills(text: string): string[] {
  const found: string[] = [];
  for (const entry of SKILL_PATTERNS) {
    if (entry.pattern.test(text)) {
      found.push(entry.label);
    }
  }
  return found;
}

export function inferDomain(text: string): string {
  for (const entry of DOMAIN_PATTERNS) {
    if (entry.pattern.test(text)) {
      return entry.label;
    }
  }
  return '';
}

export function extractKeywords(text: string): string[] {
  const counts = new Map<string, number>();
  const words = text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) ?? [];
  for (const word of words) {
    const clean = word.replace(/^[.-]+|[.-]+$/g, '');
    if (clean.length < 3 || STOP_WORDS.has(clean)) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 35)
    .map(([word]) => word);
}
