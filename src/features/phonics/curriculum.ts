export interface Word {
  text: string;
  lesson: number;
  chunks: string[];
}

export interface Lesson {
  id: number;
  title: string;
  reference: string;
  sounds: string[];
  words: Word[];
}

export const CURRICULUM_SOURCE =
  'https://cdn.oxfordowl.co.uk/2023/05/31/13/03/27/0ea1977a-a6be-4307-9628-3dc2056a7fd6/Floppys_Phonics_Teaching%20Progression_Chart.pdf';

/** An original, deliberately partial practice sequence, NOT an Oxford assessment. */
const chapters: [string, string, string, string][] = [
  ['First little sounds', '1+', 's a t p', 'tap sat pat sap at'],
  [
    'Map your adventure',
    '1+',
    'i n m d',
    'map mat man pan pin pit sit sip tip tin dip dim sad dad mad nap tan',
  ],
  ['Into the garage', '1+', 'g o c k', 'cat cap can dog dig dot pot top cot got gap pig kit kid'],
  [
    'Mud delivery',
    '1+',
    'ck e u r',
    'mud mug rug run rat red pen pet ten net nut sun cup cut duck sock rock pack',
  ],
  [
    'Little helpers',
    '1+',
    'h b f ff',
    'bag bat bed big bug bus hen hat hot hop hug fun fan fin fed huff',
  ],
  [
    'Sound check',
    '1+',
    'l ll ss',
    'lap lip log leg lid let lot bell fill hill doll hiss miss mess kiss',
  ],
  [
    'Jet hangar',
    '2',
    'j v w x y z',
    'jet jam jug van vet web wet wig wax box fox six mix yes zip zap',
  ],
  [
    'Ship rescue',
    '2',
    'zz qu ch sh',
    'buzz quit quiz quick chin chip chop chat ship shop fish dish shed shut',
  ],
  [
    'Listen to the ending',
    '2',
    'th ng',
    'thin thick thud this that them moth ring sing song long bang wing king',
  ],
  [
    'Rainy-day delivery',
    '3',
    'ai ee igh',
    'rain tail mail sail nail main seed see feel feet jeep deep night light right high',
  ],
  [
    'Harbour and moon',
    '3',
    'oa oo',
    'boat coat goat road toad load moon boot food roof room zoom book look foot good',
  ],
  [
    'Town patrol',
    '3',
    'ar or ur',
    'car park farm dark jar horn fork corn sort short fur burn turn hurt',
  ],
  [
    'Outdoor explorers',
    '3',
    'ow oi ear air',
    'cow now down town coin soil oil join ear near hear year air fair hair pair',
  ],
  [
    'Road builders',
    '4',
    'st nd nt mp',
    'stop step stem best nest hand sand pond tent bent lift gift jump lamp',
  ],
  [
    'Heavy transport',
    '4',
    'fl tr cr pl',
    'flag flat frog drip drop drum crab clap clip plan plug truck train green',
  ],
  [
    'Another spelling',
    '4+',
    'ay ea ie ow',
    'day hay pay play stay sea tea leaf beak team seat pie tie lie low snow grow show',
  ],
  [
    'The split digraph',
    '5',
    'a-e i-e o-e',
    'game name cake lake gate plane plate bike kite time line five home cone rope bone stone',
  ],
  [
    'Beyond the base',
    '5',
    'oy ou ir aw u-e',
    'boy toy joy out loud cloud shout bird girl dirt shirt saw paw claw tube cube tune',
  ],
];

const graphemes = [
  'igh',
  'air',
  'ear',
  'ck',
  'ff',
  'll',
  'ss',
  'zz',
  'qu',
  'ch',
  'sh',
  'th',
  'ng',
  'ai',
  'ee',
  'oa',
  'oo',
  'ar',
  'or',
  'ur',
  'ow',
  'oi',
  'ay',
  'ea',
  'ie',
  'oy',
  'ou',
  'ir',
  'aw',
];

/** Visual spelling groups, not an IPA transcription or synthesized phoneme audio. */
export function segment(word: string): string[] {
  if (/^[a-z]*[aiou][^aeiou]e$/.test(word)) {
    return [...segment(word.slice(0, -3)), `${word.at(-3)}…e`, word.at(-2)!];
  }
  const chunks: string[] = [];
  for (let index = 0; index < word.length; ) {
    const part = graphemes.find((candidate) => word.startsWith(candidate, index)) ?? word[index];
    chunks.push(part);
    index += part.length;
  }
  return chunks;
}

export const lessons: Lesson[] = chapters.map(([title, reference, sounds, vocabulary], id) => ({
  id,
  title,
  reference,
  sounds: sounds.split(' '),
  words: vocabulary.split(' ').map((text) => ({ text, lesson: id, chunks: segment(text) })),
}));

export function difficultyFor(lesson: number): string {
  if (lesson <= 6) return '1 · First sounds';
  if (lesson <= 8) return '2 · Consonant pairs';
  if (lesson <= 12) return '3 · Vowel teams';
  if (lesson <= 14) return '4 · Consonant blends';
  return '5 · New spellings';
}

export const allWords = lessons.flatMap((lesson) => lesson.words);
export const wordByText = new Map(allWords.map((word) => [word.text, word]));

export const themes = [
  {
    value: 0,
    id: 'digger',
    name: 'Digger',
    icon: '🚜',
    mission: 'Clear the mud. Build a little road.',
  },
  {
    value: 1,
    id: 'fire',
    name: 'Fire engine',
    icon: '🚒',
    mission: 'Spray the water. Put out the fire!',
  },
  {
    value: 4,
    id: 'tank',
    name: 'Tank',
    icon: '🛡️',
    mission: 'Hit the enemy castle. Complete 20 hits!',
  },
  {
    value: 5,
    id: 'bomber',
    name: 'Bomber',
    icon: '✈️',
    mission: 'Bomb the enemy house. Complete 20 drops!',
  },
] as const;
export type ThemeId = (typeof themes)[number]['id'];

export const placementQuestions = [
  { target: 'map', options: ['map', 'tap', 'lap'], lesson: 1 },
  { target: 'cat', options: ['cat', 'cap', 'can'], lesson: 2 },
  { target: 'pin', options: ['pin', 'pan', 'pen'], lesson: 1 },
  { target: 'dog', options: ['dog', 'dig', 'dot'], lesson: 2 },
  { target: 'sun', options: ['sun', 'run', 'fun'], lesson: 3 },
  { target: 'bed', options: ['bed', 'red', 'bag'], lesson: 4 },
] as const;
