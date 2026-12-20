import type { CoverLetterData, CoverLetterFieldKey } from './letter';
import type { ParsedJobPost } from './jobParser';
import type { ParsedResume } from './resumeParser';

export interface AutoFillResult {
  data: CoverLetterData;
  filledKeys: CoverLetterFieldKey[];
  matchedSkills: string[];
}

const METRIC_REGEX = /(\d+(?:\.\d+)?%|\$[\d,.]+[KMBkmb]?|\b\d+(?:\.\d+)?x\b|\b\d+\+?\s+(?:hours?|days?|weeks?|months?|users?|customers?|clients?|engineers?|projects?|experiments?|pipelines?)\b)/i;

function lowercaseFirst(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return '';
  // Preserve acronyms like "SQL" or "AWS".
  if (/^[A-Z]{2,}/.test(trimmed)) return trimmed;
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function stripTrailingPunctuation(str: string): string {
  return str.trim().replace(/[.!?;:,]+$/, '').trim();
}

function formatSkillList(skills: string[]): string {
  const unique = [...new Set(skills)].slice(0, 3);
  if (unique.length === 0) return '';
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} and ${unique[1]}`;
  return `${unique[0]}, ${unique[1]}, and ${unique[2]}`;
}

function scoreBullet(bullet: string, jobKeywords: string[], jobSkills: string[]): number {
  const lower = bullet.toLowerCase();
  let score = 0;

  if (METRIC_REGEX.test(bullet)) {
    score += 5;
  }
  for (const skill of jobSkills) {
    if (lower.includes(skill.toLowerCase())) {
      score += 3;
    }
  }
  for (const kw of jobKeywords) {
    if (lower.includes(kw)) {
      score += 1;
    }
  }
  return score;
}

function splitAchievementAndOutcome(bullets: string[], job: ParsedJobPost | null): {
  achievement: string;
  measurableOutcome: string;
} {
  if (bullets.length === 0) {
    return { achievement: '', measurableOutcome: '' };
  }

  const jobKeywords = job?.keywords ?? [];
  const jobSkills = job?.requiredSkills ?? [];

  const ranked = [...bullets].sort(
    (a, b) => scoreBullet(b, jobKeywords, jobSkills) - scoreBullet(a, jobKeywords, jobSkills)
  );
  const best = stripTrailingPunctuation(ranked[0]);

  // Split explicit result clauses like ", resulting in ...", ", cutting ...", ", reducing ...", ", increasing ...", ", saving ...".
  const outcomeSplit =
    /^(.+?)(?:,?\s+(?:resulting in|leading to|achieving|delivering|driving|generating|cutting|reducing|increasing|improving|saving|boosting|lifting)\s+)(.+)$/i.exec(
      best
    );

  if (outcomeSplit) {
    const rawAchievement = stripTrailingPunctuation(outcomeSplit[1]);
    const rawOutcome = stripTrailingPunctuation(outcomeSplit[2]);
    // Ensure outcome reads naturally after "resulting in ...".
    const outcome = /^(?:a|an|the|\d|\$)/i.test(rawOutcome)
      ? lowercaseFirst(rawOutcome)
      : `measurable gains including ${lowercaseFirst(rawOutcome)}`;
    return {
      achievement: lowercaseFirst(rawAchievement),
      measurableOutcome: outcome,
    };
  }

  // If the bullet itself contains a metric (e.g., "Reduced deploy times by 40% across 12 services"),
  // keep the full action as achievement and look for a second metric bullet or synthesize a clean outcome phrase.
  const secondWithMetric = ranked.slice(1).find((b) => METRIC_REGEX.test(b));
  const metricInBest = METRIC_REGEX.exec(best);

  if (secondWithMetric) {
    const secondClause = stripTrailingPunctuation(secondWithMetric);
    return {
      achievement: lowercaseFirst(best),
      measurableOutcome: `consistent improvements, including ${lowercaseFirst(secondClause)}`,
    };
  }

  if (metricInBest) {
    return {
      achievement: lowercaseFirst(best),
      measurableOutcome: `measurable team impact (${metricInBest[0]}) and improved execution`,
    };
  }

  return {
    achievement: lowercaseFirst(best),
    measurableOutcome: 'stronger cross-functional delivery and reliable operational results',
  };
}

function buildCompetency(matchedSkills: string[], field: string): string {
  if (matchedSkills.length >= 2) {
    return `apply ${matchedSkills[0]} and ${matchedSkills[1]} to solve complex business problems`;
  }
  if (matchedSkills.length === 1) {
    return `apply ${matchedSkills[0]} to deliver measurable results across teams`;
  }
  if (field) {
    return `execute high-impact ${field} initiatives from planning through delivery`;
  }
  return '';
}

export function buildAutoFilledLetter(
  job: ParsedJobPost | null,
  resume: ParsedResume | null,
  current: CoverLetterData
): AutoFillResult {
  const next: CoverLetterData = { ...current };
  const filledKeys: CoverLetterFieldKey[] = [];

  const setIfPresent = (key: CoverLetterFieldKey, value: string | undefined) => {
    const cleaned = (value ?? '').trim();
    if (cleaned) {
      next[key] = cleaned;
      filledKeys.push(key);
    }
  };

  // Resume personal details
  if (resume) {
    setIfPresent('yourName', resume.yourName);
    setIfPresent('phone', resume.phone);
    setIfPresent('email', resume.email);
    setIfPresent('yourCityState', resume.yourCityState);
    setIfPresent('yearsExperience', resume.yearsExperience);
    setIfPresent('previousJobTitle', resume.previousJobTitle);
    setIfPresent('previousCompany', resume.previousCompany);
  }

  // Job post recipient & target role details.
  // Clear job-owned fields first when a job post is loaded so stale values from an earlier job do not linger.
  if (job) {
    next.hiringManager = '';
    next.companyName = '';
    next.companyAddress = '';
    next.companyCityStateZip = '';
    next.jobTitle = '';
    next.specificReason = '';
    next.goalOrInitiative = '';

    setIfPresent('hiringManager', job.hiringManager);
    setIfPresent('companyName', job.companyName);
    setIfPresent('companyAddress', job.companyAddress);
    setIfPresent('companyCityStateZip', job.companyCityStateZip);
    setIfPresent('jobTitle', job.jobTitle);
    setIfPresent('specificReason', job.specificReason);
    setIfPresent('goalOrInitiative', job.goalOrInitiative);
  }

  // Cross-matched skills & domain
  const resumeSkills = resume?.skills ?? [];
  const jobSkills = job?.requiredSkills ?? [];
  const jobSkillLower = new Set(jobSkills.map((s) => s.toLowerCase()));
  const matchedSkills = resumeSkills.filter((s) => jobSkillLower.has(s.toLowerCase()));

  const prioritizedSkills =
    matchedSkills.length > 0
      ? matchedSkills
      : resumeSkills.length > 0
        ? resumeSkills
        : jobSkills;

  const chosenField = job?.field || resume?.field || '';
  setIfPresent('field', chosenField);
  setIfPresent('keySkill', formatSkillList(prioritizedSkills));

  // Cross-matched experience & impact
  if (resume && resume.bullets.length > 0) {
    const { achievement, measurableOutcome } = splitAchievementAndOutcome(resume.bullets, job);
    setIfPresent('achievement', achievement);
    setIfPresent('measurableOutcome', measurableOutcome);
  }

  const competency = buildCompetency(prioritizedSkills, chosenField);
  setIfPresent('competency', competency);

  return {
    data: next,
    filledKeys,
    matchedSkills,
  };
}
