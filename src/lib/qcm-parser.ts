export type AnswerValue = string | string[] | string[][];
export type AnswerMap = Record<number, AnswerValue>;

export interface ParsedAnswerKeyResult {
  answers: Record<number, string[]>;
  alternatives: Record<number, string[][]>;
  removedQuestions: number[];
}

const REMOVED_TOKEN_REGEX = /^(?:x|annul[eé]e?s?|retir[eé]e?s?|-)$/i;

function extractAnswerLetters(segment: string): string[] {
  return segment
    .toUpperCase()
    .replace(/[^A-E]/g, "")
    .split("")
    .filter((v, i, a) => a.indexOf(v) === i)
    .sort();
}

function splitNumberedEntries(
  cleaned: string,
  maxQuestions: number
): Array<{ qNum: number; rawValue: string }> {
  const headerRegex = /(?:^|[\s,;])(?:Q|q)?\s*(\d{1,3})\s*[:.\-)\/]\s*/g;
  const matches: Array<{ qNum: number; valueStart: number; matchStart: number }> = [];
  let m: RegExpExecArray | null;

  while ((m = headerRegex.exec(cleaned)) !== null) {
    const qNum = parseInt(m[1], 10);
    if (qNum > 0 && qNum <= maxQuestions) {
      matches.push({
        qNum,
        matchStart: m.index,
        valueStart: m.index + m[0].length,
      });
    }
  }

  if (matches.length === 0) return [];

  return matches.map((entry, idx) => {
    const nextStart =
      idx + 1 < matches.length ? matches[idx + 1].matchStart : cleaned.length;
    const rawValue = cleaned
      .slice(entry.valueStart, nextStart)
      .replace(/[\s,;]+$/g, "")
      .trim();
    return { qNum: entry.qNum, rawValue };
  });
}

/**
 * Normalizes any answer value into clean non-empty answer sets (e.g. [["A"], ["B","C"]]).
 */
export function getAnswerSets(value: AnswerValue | undefined): string[][] {
  if (!value) return [];
  if (typeof value === "string") {
    return value
      .split("|")
      .map((set) =>
        set
          .split(",")
          .map((answer) => answer.trim().toUpperCase())
          .filter((a) => /^[A-E]$/.test(a))
      )
      .filter((set) => set.length > 0);
  }
  if (!Array.isArray(value) || value.length === 0) return [];
  if (Array.isArray(value[0])) {
    return (value as string[][])
      .map((set) =>
        Array.isArray(set)
          ? set
              .map((answer) => String(answer).trim().toUpperCase())
              .filter((a) => /^[A-E]$/.test(a))
          : []
      )
      .filter((set) => set.length > 0);
  }
  const single = (value as string[])
    .map((answer) => String(answer).trim().toUpperCase())
    .filter((a) => /^[A-E]$/.test(a));
  return single.length > 0 ? [single] : [];
}

/**
 * Serializes answer sets into Firestore-safe pipe/comma strings ("A,B|C,D")
 * because Cloud Firestore forbids nested arrays (string[][]).
 */
export function serializeAnswersForFirestore(
  answers: Record<string | number, AnswerValue | undefined>
): Record<number, string> {
  const serialized: Record<number, string> = {};
  Object.entries(answers).forEach(([key, value]) => {
    const qNum = Number(key);
    if (!Number.isInteger(qNum) || qNum <= 0) return;
    const sets = getAnswerSets(value);
    if (sets.length > 0) {
      serialized[qNum] = sets.map((set) => set.join(",")).join("|");
    }
  });
  return serialized;
}

/**
 * Parses raw text into answer key sets + alternatives ("ou" / "|") + removed questions ("X" / "annulée").
 */
export function parseAnswerKeyText(
  text: string,
  maxQuestions = 200
): ParsedAnswerKeyResult {
  const answers: Record<number, string[]> = {};
  const alternatives: Record<number, string[][]> = {};
  const removedSet = new Set<number>();

  if (!text || !text.trim()) {
    return { answers, alternatives, removedQuestions: [] };
  }

  const cleaned = text.trim();
  const numberedEntries = splitNumberedEntries(cleaned, maxQuestions);

  const processEntry = (qNum: number, rawValue: string) => {
    const val = rawValue.replace(/[\s,;]+$/g, "").trim();
    if (!val) return;

    if (REMOVED_TOKEN_REGEX.test(val)) {
      removedSet.add(qNum);
      delete answers[qNum];
      delete alternatives[qNum];
      return;
    }

    const segments = val
      .split(/\s*\|\s*|\s+\bou\b\s+/i)
      .map((seg) => extractAnswerLetters(seg))
      .filter((letters) => letters.length > 0);

    if (segments.length > 0) {
      removedSet.delete(qNum);
      answers[qNum] = segments[0];
      if (segments.length > 1) {
        alternatives[qNum] = segments.slice(1);
      } else {
        delete alternatives[qNum];
      }
    }
  };

  if (numberedEntries.length > 0) {
    for (const entry of numberedEntries) {
      processEntry(entry.qNum, entry.rawValue);
    }
  } else {
    const tokens = cleaned
      .split(/[\n,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    let currentQuestion = 1;
    for (const token of tokens) {
      if (currentQuestion > maxQuestions) break;
      processEntry(currentQuestion, token);
      currentQuestion++;
    }
  }

  return {
    answers,
    alternatives,
    removedQuestions: Array.from(removedSet).sort((a, b) => a - b),
  };
}

/**
 * Backwards-compatible simple answer parser.
 */
export function parseAnswersText(
  text: string,
  maxQuestions = 200
): Record<number, string[]> {
  return parseAnswerKeyText(text, maxQuestions).answers;
}
