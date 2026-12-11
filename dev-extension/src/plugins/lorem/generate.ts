import { LOREM_WORDS } from './wordbank';

/** The literal opening of the traditional Lorem Ipsum text, word-by-word (no punctuation). */
const CLASSIC_OPENING_WORDS: readonly string[] = [
  'lorem',
  'ipsum',
  'dolor',
  'sit',
  'amet',
  'consectetur',
  'adipiscing',
  'elit',
];

/** The canonical opening sentence every real lorem generator starts with when asked to. */
const CLASSIC_SENTENCE = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';

const MIN_SENTENCE_WORDS = 6;
const MAX_SENTENCE_WORDS = 18;
const MIN_PARAGRAPH_SENTENCES = 3;
const MAX_PARAGRAPH_SENTENCES = 7;
const COMMA_PROBABILITY = 0.14;

/** Random integer in [min, max], inclusive on both ends. */
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickWord(): string {
  const idx = randomInt(0, LOREM_WORDS.length - 1);
  return LOREM_WORDS[idx] ?? 'lorem';
}

function capitalize(word: string): string {
  return word.length === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1);
}

/** Builds one random sentence: 6-18 words, occasional commas, capitalized, period-terminated. */
function buildSentence(): string {
  const length = randomInt(MIN_SENTENCE_WORDS, MAX_SENTENCE_WORDS);
  const words: string[] = [];
  for (let i = 0; i < length; i++) {
    words.push(pickWord());
  }

  const parts = words.map((word, i) => {
    const isLast = i === words.length - 1;
    const addComma = !isLast && i > 0 && Math.random() < COMMA_PROBABILITY;
    return addComma ? `${word},` : word;
  });

  const first = parts[0] ?? 'lorem';
  parts[0] = capitalize(first);
  return `${parts.join(' ')}.`;
}

/**
 * Generates `count` random words from the classic Lorem Ipsum corpus, space-separated.
 * When `startClassic` is true, the leading words are the literal canonical opening
 * ("lorem ipsum dolor sit amet consectetur adipiscing elit") truncated to fit `count`.
 */
export function generateWords(count: number, startClassic = false): string {
  const n = Math.max(1, Math.floor(count));
  const words: string[] = [];

  if (startClassic) {
    for (const word of CLASSIC_OPENING_WORDS) {
      if (words.length >= n) break;
      words.push(word);
    }
  }
  while (words.length < n) {
    words.push(pickWord());
  }

  return words.join(' ');
}

/**
 * Generates `count` sentences, each 6-18 words, capitalized and period-terminated, joined
 * with spaces. When `startClassic` is true, the first sentence is the canonical opening.
 */
export function generateSentences(count: number, startClassic = false): string {
  const n = Math.max(1, Math.floor(count));
  const sentences: string[] = [];

  if (startClassic) {
    sentences.push(CLASSIC_SENTENCE);
  }
  while (sentences.length < n) {
    sentences.push(buildSentence());
  }

  return sentences.join(' ');
}

/**
 * Generates `count` paragraphs (each 3-7 sentences), separated by a blank line. When
 * `startClassic` is true, only the very first paragraph opens with the canonical sentence.
 */
export function generateParagraphs(count: number, startClassic = false): string {
  const n = Math.max(1, Math.floor(count));
  const paragraphs: string[] = [];

  for (let p = 0; p < n; p++) {
    const sentenceCount = randomInt(MIN_PARAGRAPH_SENTENCES, MAX_PARAGRAPH_SENTENCES);
    const sentences: string[] = [];

    if (p === 0 && startClassic) {
      sentences.push(CLASSIC_SENTENCE);
    }
    while (sentences.length < sentenceCount) {
      sentences.push(buildSentence());
    }

    paragraphs.push(sentences.join(' '));
  }

  return paragraphs.join('\n\n');
}
