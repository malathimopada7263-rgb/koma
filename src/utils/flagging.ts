import { ClaimAnswer, ClaimRecord, LostFoundItem, SuspiciousFlag } from '../types/claimCheck';
import { generateId, tokenizeText } from './format';

const GENERIC_PHRASES = [
  'it is mine',
  "it's mine",
  'thats mine',
  "that's mine",
  'i lost it',
  'lost this',
  'please return',
  'give it back',
  'dont remember',
  "don't remember",
  'not sure',
  'i forgot',
  'same as photo',
  'looks like mine',
  'no idea',
  'idk',
];

/**
 * Computes transparent keyword overlap (0-100) between a claimant's answers
 * and the finder's sealed expected answers. Never exposed to the public.
 */
export function calculateAnswerAlignment(
  item: LostFoundItem,
  answers: ClaimAnswer[]
): number {
  const questions = item.privateVault.questions;
  if (questions.length === 0) return 0;

  let weightedMatched = 0;
  let totalWeight = 0;

  for (const question of questions) {
    const weight = question.sensitivity === 'high' ? 1.5 : 1;
    totalWeight += weight;
    const submitted = answers.find((a) => a.questionId === question.id)?.answer || '';
    const normSub = submitted.trim().toLowerCase();
    const normExp = question.expectedAnswer.trim().toLowerCase();

    if (!normSub || !normExp) continue;

    if (normSub === normExp || normSub.includes(normExp)) {
      weightedMatched += weight;
      continue;
    }

    // Numeric overlap (e.g. last 4 digits, room numbers, badge numbers)
    const expNums = normExp.match(/\d{2,}/g) || [];
    if (expNums.length > 0) {
      const hitNums = expNums.filter((n) => normSub.includes(n)).length;
      if (hitNums === expNums.length) {
        weightedMatched += weight * 0.95;
        continue;
      }
    }

    const expTokens = Array.from(new Set(tokenizeText(normExp)));
    const subTokens = new Set(tokenizeText(normSub));
    if (expTokens.length === 0) {
      if (normSub.length >= 4 && normExp.includes(normSub)) {
        weightedMatched += weight * 0.65;
      }
      continue;
    }

    let hits = 0;
    for (const token of expTokens) {
      if (
        subTokens.has(token) ||
        Array.from(subTokens).some((s) => s.startsWith(token) || token.startsWith(s))
      ) {
        hits += 1;
      }
    }
    weightedMatched += weight * (hits / expTokens.length);
  }

  return Math.round((weightedMatched / totalWeight) * 100);
}

/**
 * Evaluates transparent rule-based suspicious claim flags.
 */
export function evaluateSuspiciousFlags(params: {
  item: LostFoundItem;
  claimantId: string;
  answers: ClaimAnswer[];
  proofNote: string;
  linkedLostItem?: LostFoundItem;
  existingClaims: ClaimRecord[];
  submittedAt: string;
}): { alignmentScore: number; flags: SuspiciousFlag[] } {
  const { item, claimantId, answers, proofNote, linkedLostItem, existingClaims, submittedAt } =
    params;
  const alignmentScore = calculateAnswerAlignment(item, answers);
  const flags: SuspiciousFlag[] = [];
  const nowMs = new Date(submittedAt).getTime();

  // 1. Low answer alignment
  if (alignmentScore < 35) {
    flags.push({
      id: generateId('flag'),
      code: 'low_alignment',
      label: 'Low answer match',
      reason: `Only ${alignmentScore}% keyword overlap with the sealed verification answers.`,
      severity: 'high',
      source: 'auto',
      createdAt: submittedAt,
    });
  } else if (alignmentScore < 60) {
    flags.push({
      id: generateId('flag'),
      code: 'low_alignment',
      label: 'Partial answer match',
      reason: `Moderate (${alignmentScore}%) overlap; verify at least one high-sensitivity detail before approving.`,
      severity: 'medium',
      source: 'auto',
      createdAt: submittedAt,
    });
  }

  // 2. Generic / vague responses
  const combinedText = `${answers.map((a) => a.answer).join(' ')} ${proofNote}`
    .trim()
    .toLowerCase();
  const matchedPhrase = GENERIC_PHRASES.find((phrase) => combinedText.includes(phrase));
  const shortAnswers = answers.filter((a) => a.answer.trim().length < 4).length;

  if (matchedPhrase || shortAnswers >= Math.max(1, Math.ceil(answers.length / 2))) {
    flags.push({
      id: generateId('flag'),
      code: 'generic_answer',
      label: 'Vague or template response',
      reason: matchedPhrase
        ? `Contains generic wording ("${matchedPhrase}") instead of specific item traits.`
        : `${shortAnswers} of ${answers.length} answers are very brief (under 4 characters).`,
      severity: 'medium',
      source: 'auto',
      createdAt: submittedAt,
    });
  }

  // 3. Rapid / multiple claims by the same profile within 24h
  const recentByClaimant = existingClaims.filter((c) => {
    if (c.claimantId !== claimantId) return false;
    const diffHours = Math.abs(nowMs - new Date(c.submittedAt).getTime()) / (1000 * 60 * 60);
    return diffHours <= 24;
  });

  if (recentByClaimant.length >= 2) {
    flags.push({
      id: generateId('flag'),
      code: 'rapid_claims',
      label: 'Rapid claim activity',
      reason: `This profile submitted ${recentByClaimant.length + 1} claims within a 24-hour window.`,
      severity: 'high',
      source: 'auto',
      createdAt: submittedAt,
    });
  }

  // 4. Timeline mismatch on linked lost report
  if (linkedLostItem) {
    const foundTime = new Date(`${item.dateOccurred}T12:00:00`).getTime();
    const lostTime = new Date(`${linkedLostItem.dateOccurred}T12:00:00`).getTime();
    if (lostTime > foundTime) {
      flags.push({
        id: generateId('flag'),
        code: 'timeline_mismatch',
        label: 'Timeline mismatch',
        reason: `Linked lost report date (${linkedLostItem.dateOccurred}) is after this item was found (${item.dateOccurred}).`,
        severity: 'high',
        source: 'auto',
        createdAt: submittedAt,
      });
    }
  }

  // 5. Competing stronger claim on the same item
  const strongerOther = existingClaims.find(
    (c) =>
      c.itemId === item.id &&
      c.claimantId !== claimantId &&
      c.status !== 'rejected' &&
      c.alignmentScore >= 75 &&
      alignmentScore < 55
  );
  if (strongerOther) {
    flags.push({
      id: generateId('flag'),
      code: 'conflicting_claim',
      label: 'Stronger competing claim',
      reason: `Another active claim on this item has significantly higher answer overlap (${strongerOther.alignmentScore}%).`,
      severity: 'medium',
      source: 'auto',
      createdAt: submittedAt,
    });
  }

  return { alignmentScore, flags };
}

/**
 * Warns reporters if they accidentally include sensitive details (serial numbers,
 * phone numbers, emails, card suffixes, PINs) in the public description.
 */
export function detectPublicLeakWarnings(text: string): string[] {
  const warnings: string[] = [];
  if (!text.trim()) return warnings;

  if (/\b(serial|s\/n|imei|sn#|passcode|pin|lock\s*code)\b/i.test(text)) {
    warnings.push('Avoid mentioning serial numbers, IMEIs, or passcodes in the public description.');
  }
  if (/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(text)) {
    warnings.push('Looks like a phone number — keep contact details private.');
  }
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text)) {
    warnings.push('Looks like an email address — remove it from the public listing.');
  }
  if (/\b[A-Z0-9]{8,}\b/.test(text) && /\d/.test(text) && /[A-Z]/.test(text)) {
    warnings.push('Contains a long alphanumeric code that may act as a unique identifier.');
  }
  return warnings;
}

export function getHighestSeverity(flags: SuspiciousFlag[]): 'none' | 'low' | 'medium' | 'high' {
  if (flags.some((f) => f.severity === 'high')) return 'high';
  if (flags.some((f) => f.severity === 'medium')) return 'medium';
  if (flags.some((f) => f.severity === 'low')) return 'low';
  return 'none';
}
