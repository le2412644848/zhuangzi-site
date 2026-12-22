export interface Draft {
  line: string;
  gloss: string;
  // 电子录文的 #pN 与本站段号不同。只在引到古注时给出处。
  basis?: [anchor: number, note: string];
  alternate?: string;
  compare?: [chapter: string, paragraph: number, quote: string, observation: string];
}

export interface Study {
  title: string;
  text: string;
  turn: string;
}

export type ChapterNotes = Record<number, Study & { words: Draft[] }>;
