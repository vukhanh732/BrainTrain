export type TypingMode = "time" | "words";

export const TIME_OPTIONS = [15, 30, 60] as const;
export const WORD_OPTIONS = [10, 25, 50] as const;
export const DIFFICULTY_LEVELS = [1, 2, 3, 4, 5] as const;
export const DIFFICULTY_LABELS = ["Easy", "Steady", "Focused", "Sharp", "Expert"] as const;

const COMMON_WORDS = (
  "about above across after again air all almost along also always among answer around ask away back " +
  "because become before begin below between both bring build but call came can carry change city close " +
  "come could country course day different do down each early earth end enough even every example eye face " +
  "family far feel few find first follow food form found four friend from get give good great group grow hand " +
  "hard have head help here high home house how idea important into just keep kind know land large last later " +
  "learn leave left life light like line little live long look made make many may mean might more most move much " +
  "must name near need never new next night no now number often old once one only open other out over own part " +
  "people place play point put read real right run same school see seem set should show side small so some sound " +
  "still story study such take tell than that the their them then there these thing think this those thought three " +
  "through time together too try turn two under until up use very want water way well what when where which while " +
  "who why will with word work world would write year you young"
).split(" ");

const EXTENDED_WORDS = (
  "adapt balance clarity combine curious deliberate discover dynamic efficient energy explore flexible improve " +
  "insight language measure momentum natural observe patience precise progress rhythm signal steady strategy " +
  "thoughtful practice creative challenge confident develop focused imagine knowledge mindful pattern perform " +
  "reflect resilient respond sharpen solution structure understand versatile attention capability consistent " +
  "decision endurance feedback intention perspective productive recognise sequence technique vocabulary"
).split(" ");

const PUNCTUATION = [",", ".", ";", ":", "?", "!"] as const;

export interface PassageOptions {
  wordCount: number;
  difficulty: number;
  punctuation: boolean;
  numbers: boolean;
  rng?: () => number;
}

export function generatePassage({
  wordCount,
  difficulty,
  punctuation,
  numbers,
  rng = Math.random,
}: PassageOptions): string {
  const safeCount = Math.max(1, Math.floor(wordCount));
  const level = Math.max(1, Math.min(5, Math.round(difficulty)));
  const advancedChance = (level - 1) * 0.18;
  const words: string[] = [];

  for (let index = 0; index < safeCount; index += 1) {
    const bank = rng() < advancedChance ? EXTENDED_WORDS : COMMON_WORDS;
    let word = bank[Math.floor(rng() * bank.length)] ?? COMMON_WORDS[0];

    if (numbers && index > 0 && index % Math.max(11 - level, 5) === 0) {
      word = String(10 + Math.floor(rng() * 990));
    }

    if (punctuation) {
      if (index === 0 || words[index - 1]?.endsWith(".") || words[index - 1]?.endsWith("!") || words[index - 1]?.endsWith("?")) {
        word = word[0].toUpperCase() + word.slice(1);
      }
      const punctuationEvery = Math.max(9 - level, 4);
      if (index > 0 && index % punctuationEvery === 0) {
        const mark = PUNCTUATION[Math.floor(rng() * PUNCTUATION.length)] ?? ".";
        word += mark;
      }
    }

    words.push(word);
  }

  if (punctuation && !/[.!?]$/.test(words[words.length - 1])) {
    words[words.length - 1] += ".";
  }

  return words.join(" ");
}

export function typingMetrics(
  typed: string,
  target: string,
  elapsedMs: number,
  totalKeystrokes: number,
  correctKeystrokes: number
) {
  const matchedCharacters = Array.from(typed).reduce(
    (total, character, index) => total + (character === target[index] ? 1 : 0),
    0
  );
  const minutes = Math.max(elapsedMs / 60_000, 1 / 60_000);
  const wpm = Math.round(matchedCharacters / 5 / minutes);
  const rawWpm = Math.round(totalKeystrokes / 5 / minutes);
  const accuracy = totalKeystrokes > 0 ? correctKeystrokes / totalKeystrokes : 1;

  return { matchedCharacters, wpm, rawWpm, accuracy };
}
