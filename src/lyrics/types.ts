export type LyricLine = {
  time: number;
  text: string;
};

export type ParsedLyrics = {
  metadata: {
    ar?: string; // Artist
    ti?: string; // Title
    al?: string; // Album
    by?: string; // Creator
    offset?: number; // Offset in ms
  };
  lines: LyricLine[];
};

export type LyricsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; data: ParsedLyrics; activeIndex: number }
  | { status: 'notFound' }
  | { status: 'error'; message: string };
