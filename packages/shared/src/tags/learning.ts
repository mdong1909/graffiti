export type TagVote = {
  categoryId: string;
  fileId: string;
  reviewerId: number | null;
  example: string | null;
  fingerprint: string | null;
  decidedAt: Date | null;
  status: string;
  baseline: number | null;
  adjustment: number | null;
};

export type TagPrediction = {
  id: string;
  candidate: boolean;
  baseline: number;
  adjustment: number;
  result: "APPLIED" | "UNSURE" | null;
  rule: boolean;
};

export const tagStatus = (score: number) =>
  score >= 0.85 ? ("APPLIED" as const) : score >= 0.5 ? ("UNSURE" as const) : null;

const words = (phrase: string) => new Set(phrase.toLowerCase().match(/\p{L}{4,}/gu) ?? []);
const day = 86_400_000;

export const tagSupport = (votes: ReadonlyArray<TagVote>, pattern: string, now: number) => {
  const terms = words(pattern);
  const seen = new Set<string>();
  const sessions = new Set<string>();
  const users = new Map<number, { sum: number; weight: number; recent: number }>();
  const dates = new Set<number>();
  const supporting: Array<string> = [];
  let harm = 0;
  let help = 0;
  const sorted = [...votes].sort(
    (a, b) => (b.decidedAt?.getTime() ?? 0) - (a.decidedAt?.getTime() ?? 0),
  );
  for (const vote of sorted) {
    const { example, reviewerId, decidedAt, fingerprint, status, baseline, adjustment } = vote;
    if (
      !example ||
      !reviewerId ||
      !decidedAt ||
      !fingerprint ||
      !["APPLIED", "REMOVED"].includes(status)
    ) {
      continue;
    }
    const age = (now - decidedAt.getTime()) / day;
    const date = Math.floor(decidedAt.getTime() / day);
    const session = reviewerId + "-" + date;
    if (age < 0 || age > 180 || seen.has(fingerprint) || sessions.has(session)) {
      continue;
    }
    const other = words(example);
    const overlap = [...terms].filter((term) => other.has(term)).length;
    if (overlap < 3 || overlap / (terms.size + other.size - overlap) < 0.55) {
      continue;
    }
    seen.add(fingerprint);
    dates.add(date);
    sessions.add(session);
    const yes = status === "APPLIED";
    if (yes) {
      supporting.push(vote.fileId);
    }
    const weight = 2 ** (-age / 60);
    const user = users.get(reviewerId) ?? { sum: 0, weight: 0, recent: 0 };
    user.sum += weight * Number(yes);
    user.weight += weight;
    user.recent = Math.max(user.recent, weight);
    users.set(reviewerId, user);
    if (baseline !== null && adjustment) {
      const before = tagStatus(baseline) === "APPLIED";
      const after = tagStatus(baseline + adjustment) === "APPLIED";
      if (before !== after) {
        if (before === yes) {
          harm++;
        } else {
          help++;
        }
      }
    }
  }
  const reviewers = users.size;
  const total = seen.size;
  const fraction = reviewers
    ? [...users.values()].reduce((sum, user) => sum + user.sum / user.weight, 0) / reviewers
    : 0;
  const raw = total ? supporting.length / total : 0;
  const positive = Math.min(fraction, raw);
  const negative = Math.min(1 - fraction, 1 - raw);
  const suspended = harm >= 2 && harm > help;
  const eligible = total >= 3 && reviewers >= 2 && !suspended;
  const strength = reviewers
    ? [...users.values()].reduce((sum, user) => sum + user.recent, 0) / reviewers
    : 0;
  const direction = positive >= 0.8 ? 1 : negative >= 0.8 ? -1 : 0;
  const adjustment = eligible ? direction * 0.1 * strength * Math.max(positive, negative) : 0;
  return {
    adjustment,
    suspended,
    supporting,
    reviewers,
    total,
    propose: eligible && supporting.length >= 5 && dates.size >= 2 && positive >= 0.9,
  };
};

export type TagUndo = {
  actor: number;
  token: string;
  ids: Array<string>;
  rows: Array<{
    categoryId: string;
    status: "APPLIED" | "UNSURE" | "REMOVED";
    setBy: "AI" | "PERSON";
    example: string | null;
    reviewerId: number | null;
    decidedAt: string | null;
    baseline: number | null;
    adjustment: number | null;
  }>;
};
