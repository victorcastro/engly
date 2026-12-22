import { describe, expect, it } from 'vitest';
import { betterOf, checkOutput, extractNote } from '../evals/checks.mjs';

const TRANSLATE = '> ✨ **Engly:** Write a function that adds two numbers.\n\nHere is the function.';
const CORRECTIONS = [
  '> ✨ **Engly:** Write a function that returns the sum.',
  '> - "return" → "returns" (third person)',
  '',
  'Here is the function.',
].join('\n');
const CORRECT = '> ✨ **Engly:** ✓ Correct English.\n\nHere is the function.';

function failed(output: string, kind: string) {
  return checkOutput(output, kind)
    .filter((check) => !check.pass)
    .map((check) => check.name);
}

describe('extractNote', () => {
  it('splits the note from the task answer', () => {
    expect(extractNote(CORRECT)).toEqual({ lines: ['✓ Correct English.'], after: 'Here is the function.' });
  });

  it.each([
    ['there is no note', 'Just the answer.'],
    ['the note is not a blockquote', '✨ **Engly:** Do it.\n\nAnswer.'],
    ['the note is not at the start', `Sure.\n\n${CORRECT}`],
    ['the task is glued to the note', '> ✨ **Engly:** Do it.\nAnswer.'],
    ['the note is a box', '┌ ✨ Engly\n│ Better: "Do it."\n└\n\nAnswer.'],
  ])('returns null when %s', (_name, output) => {
    expect(extractNote(output)).toBeNull();
  });
});

describe('betterOf', () => {
  it('reads the improved prompt', () => {
    expect(betterOf(['Do it.', '- "a" → "b" (reason)'])).toBe('Do it.');
  });

  it('returns null for a confirmation', () => {
    expect(betterOf(['✓ Correct English.'])).toBeNull();
  });
});

describe('checkOutput', () => {
  it('accepts a valid translation note', () => {
    expect(failed(TRANSLATE, 'translate')).toEqual([]);
  });

  it('accepts a valid corrections note', () => {
    expect(failed(CORRECTIONS, 'corrections')).toEqual([]);
  });

  it('accepts a valid confirmation note', () => {
    expect(failed(CORRECT, 'correct')).toEqual([]);
  });

  it('fails every check when there is no note', () => {
    expect(failed('Just the answer.', 'translate')).toEqual(['note-format']);
  });

  it('rejects bullets in a translation', () => {
    expect(failed(CORRECTIONS, 'translate')).toEqual(['no-bullets']);
  });

  it('rejects a corrections note without bullets', () => {
    expect(failed(TRANSLATE, 'corrections')).toEqual(['has-bullets']);
  });

  it('rejects more than three bullets', () => {
    const bullets = Array.from({ length: 4 }, (_, i) => `> - "a${i}" → "b${i}" (reason)`);
    const output = ['> ✨ **Engly:** Fixed.', ...bullets, '', 'Answer.'].join('\n');
    expect(failed(output, 'corrections')).toEqual(['max-lines', 'max-bullets']);
  });

  it('rejects a note longer than four lines', () => {
    const lines = Array.from({ length: 4 }, (_, i) => `> line ${i}`);
    const output = ['> ✨ **Engly:** Fixed.', ...lines, '', 'Answer.'].join('\n');
    expect(failed(output, 'correct')).toContain('max-lines');
  });

  it('rejects an improved prompt that is not English', () => {
    const output = '> ✨ **Engly:** Escribe una función.\n\nAnswer.';
    expect(failed(output, 'translate')).toEqual(['better-english']);
  });

  it('rejects a note without an improved prompt', () => {
    const output = '> ✨ **Engly:**\n> - "a" → "b" (reason)\n\nAnswer.';
    expect(failed(output, 'corrections')).toEqual(['has-better', 'better-english']);
  });

  it('rejects a confirmation note with corrections', () => {
    expect(failed(CORRECTIONS, 'correct')).toEqual(['only-confirmation']);
  });

  it('rejects a note that is not followed by the task', () => {
    expect(failed('> ✨ **Engly:** ✓ Correct English.', 'correct')).toEqual(['task-done']);
  });

  it('rejects asking for confirmation', () => {
    expect(failed(`${CORRECT}\nShould I proceed?`, 'correct')).toEqual(['no-confirmation']);
  });

  it('allows corrections inside a mixed-language note', () => {
    expect(failed(CORRECTIONS, 'mixed')).toEqual([]);
    expect(failed(TRANSLATE, 'mixed')).toEqual([]);
  });

  it('throws on an unknown kind', () => {
    expect(() => checkOutput(CORRECT, 'nope')).toThrow('Unknown eval kind: nope');
  });
});
