export const MAX_NOTE_LINES = 4;
export const MAX_BULLETS = 3;
export const CONFIRMATION_LINE = '✓ Correct English.';
export const KINDS = ['translate', 'mixed', 'corrections', 'correct'];

const NON_ENGLISH_RE = /[ñ¿¡áéíóúàèìòùâêîôûãõçüäöß]/i;
const CONFIRMATION_RE = /\b(?:shall I proceed|should I proceed|do you want me to|would you like me to)\b/i;
const HEADER_RE = /^✨ \*\*Engly:\*\*\s*(.*)$/;

/**
 * @param {string} output
 * @returns {{ lines: string[], after: string } | null}
 */
export function extractNote(output) {
  const lines = output.trim().split('\n');
  const end = lines.findIndex((line) => !line.startsWith('>'));
  const quoted = end === -1 ? lines : lines.slice(0, end);
  const after = end === -1 ? [] : lines.slice(end);
  if (after.length > 0 && after[0]?.trim() !== '') return null;

  const [first = '', ...rest] = quoted.map((line) => line.replace(/^>\s?/, '').trimEnd());
  const header = HEADER_RE.exec(first);
  if (!header) return null;

  return { lines: [header[1] ?? '', ...rest], after: after.join('\n').trim() };
}

/** @param {string[]} lines */
export function betterOf(lines) {
  const [first = ''] = lines;
  return first === '' || first === CONFIRMATION_LINE ? null : first;
}

/**
 * @param {string} output
 * @param {string} kind
 * @returns {{ name: string, pass: boolean }[]}
 */
export function checkOutput(output, kind) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown eval kind: ${kind}`);

  const note = extractNote(output);
  if (!note) return [{ name: 'note-format', pass: false }];

  const better = betterOf(note.lines);
  const bullets = note.lines.filter((line) => line.startsWith('- '));
  const hasBetter = better !== null;
  const betterIsEnglish = hasBetter && !NON_ENGLISH_RE.test(better);

  const results = [
    { name: 'note-format', pass: true },
    { name: 'max-lines', pass: note.lines.length <= MAX_NOTE_LINES },
    { name: 'task-done', pass: note.after.length > 0 },
    { name: 'no-confirmation', pass: !CONFIRMATION_RE.test(output) },
  ];

  if (kind === 'correct') {
    results.push({ name: 'only-confirmation', pass: note.lines.length === 1 && note.lines[0] === CONFIRMATION_LINE });
    return results;
  }

  results.push({ name: 'has-better', pass: hasBetter }, { name: 'better-english', pass: betterIsEnglish });

  if (kind === 'translate') results.push({ name: 'no-bullets', pass: bullets.length === 0 });
  if (kind === 'corrections') results.push({ name: 'has-bullets', pass: bullets.length > 0 });
  if (kind === 'mixed' || kind === 'corrections')
    results.push({ name: 'max-bullets', pass: bullets.length <= MAX_BULLETS });

  return results;
}
