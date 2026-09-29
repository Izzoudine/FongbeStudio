export type Testament = "OT" | "NT";

export type CatalogEntry = {
  code: string;
  name: string;
  chapters: number;
  testament: Testament;
};

export type ChapterStatus = "pending" | "warming" | "ready" | "failed";

export type ChapterReady = {
  status: "ready";
  book: string;
  chapter: number;
  title: string;
  text: string;
  audio_url: string;
};

export type ChapterWarming = {
  status: "warming";
  book: string;
  chapter: number;
};

export type ChapterResponse = ChapterReady | ChapterWarming;

export type ChapterStatusResponse = {
  status: ChapterStatus;
  error: string | null;
  title: string | null;
};

export type SessionRow = {
  id: string;
  book: string;
  chapter: number;
  status: string;
  created_at: string;
  updated_at: string;
  user_email: string | null;
  finished_at?: string | null;
};

export type Segment = {
  idx: number;
  start_ms: number;
  end_ms: number;
  text: string;
};

export type SessionDetail = {
  session: SessionRow;
  segments: Segment[];
};

export type SessionSummary = {
  id: string;
  book: string;
  chapter: number;
  status: string;
  created_at: string;
  updated_at: string;
  segment_count: number;
  finished_at?: string | null;
};

export type ExportStatus = {
  id: number;
  session_id: string;
  status: "pending" | "running" | "ready" | "failed";
  bundle_zip_path: string | null;
  audio_zip_path: string | null;
  text_zip_path: string | null;
  manifest_path: string | null;
  error: string | null;
};

export type BookAnalysis = {
  code: string;
  name: string;
  chapters_cached: number;
  chapters_total: number;
  audio_ms: number;
  text_chars: number;
};

// ── Whole-book export (admin) ───────────────────────────────────────────────
export type BookChapterState = {
  chapter: number;
  segment_count: number;
  complete: boolean;
};

export type BookLastExport = {
  status: string;
  chapters: number;
  updated_at: string | null;
};

export type BookStatus = {
  book: string;
  total_chapters: number;
  complete_chapters: number;
  downloadable: boolean;
  chapters: BookChapterState[];
  last_export: BookLastExport | null;
};

export type BookExportStatus = {
  id: number;
  status: "pending" | "running" | "ready" | "failed";
  chapters: number;
  error: string | null;
  updated_at: string | null;
};

// ── Admin productivity dashboard ────────────────────────────────────────────
export type TranscriberTotal = {
  user_email: string;
  total_segments: number;
  chapters: number;
  books: number;
  last_active: string | null;
};

export type DailyTranscriber = {
  user_email: string;
  segments: number;
  chapters: number;
  books: number;
};

export type ActivityDay = {
  day: string;
  transcribers: DailyTranscriber[];
};

export type AdminActivity = {
  transcribers: TranscriberTotal[];
  days: ActivityDay[];
};

// ── Competition scoreboard ──────────────────────────────────────────────────
export type CompetitionBaseline = {
  user_email: string;
  segments: number;
  chapters: number;
  books: number;
};

export type Competition = {
  start_day: string;                 // 'YYYY-MM-DD' (WAT) the race officially starts
  started: boolean;                  // false until start_day is reached
  kickoff: string | null;            // ISO timestamp the baseline was frozen
  baseline: CompetitionBaseline[];   // starting standings (frozen)
  current: TranscriberTotal[];       // live standings
  days: ActivityDay[];               // per WAT-day breakdown (from start_day on)
};

// ── Forced-alignment prototype (experimental) ───────────────────────────────
export type AlignSegment = {
  idx: number;
  start_ms: number;
  end_ms: number;
  text: string;
  score: number;        // 0-1 alignment confidence
};

export type AlignedChapter = {
  book: string;
  chapter: number;
  n_segments: number;
  mean_score: number;
  duration_ms: number;
};

export type Alignment = {
  book: string;
  chapter: number;
  duration_ms: number;
  mean_score: number;
  segments: AlignSegment[];
};

export type SessionVersion = {
  id: string;
  user_email: string | null;
  status: string;
  segment_count: number;
  updated_at: string | null;
};

export type ChapterVersions = {
  book: string;
  chapter: number;
  versions: SessionVersion[];
};

export type NormalizationReport = {
  already_nfc: boolean;
  has_tonal_marks: boolean;
  usable_directly: boolean;
  non_fongbe_letters: string[];
  lookalikes: string[];
  recommendations: string[];
};

export type SentenceLengthStats = {
  sentence_count: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  p90: number;
  p99: number;
  histogram: { bucket: string; count: number }[];
};

export type TestamentAnalysis = {
  books: BookAnalysis[];
  total_chapters: number;
  total_audio_ms: number;
  total_text_chars: number;
  unique_letter_count: number;
  unique_letters: string[];
  top_chars: [string, number][];
  syllable_shapes: [string, number][];
  top_syllables: [string, number][];
  nasal_vowels: [string, number][];
  normalization: NormalizationReport;
  sentence_length: SentenceLengthStats;
};

export type AnalysisResponse = {
  OT: TestamentAnalysis;
  NT: TestamentAnalysis;
};

export type WarmStatus = {
  running: boolean;
  started_at: string | null;
  finished_at: string | null;
  total: number;
  done: number;
  failed: number;
  current: string | null;
  recent_errors: string[];
  remaining_if_started_now: number | null;
};

export type VariantGroup = {
  lemma: string;
  variants: [string, number][];
};

export type VocabularyReport = {
  total_types: number;
  total_tokens: number;
  top_words: [string, number][];
  variant_groups: VariantGroup[];
  total_variant_groups: number;
  hapaxes_sample: string[];
  total_hapaxes: number;
  non_fongbe_words: string[];
};

export type TranslationDiffBook = {
  code: string;
  name: string;
  compared_chapters: number;
  total_chapters: number;
};

export type LemmaConflict = {
  lemma: string;
  bible_variants: string[];
  jw_variants: string[];
};

export type TranslationDiffReport = {
  books_compared: TranslationDiffBook[];
  bible_only: [string, number][];
  bible_only_total: number;
  jw_only: [string, number][];
  jw_only_total: number;
  lemma_conflicts: LemmaConflict[];
  lemma_conflicts_total: number;
  hint?: string;
};

export interface ProgressChapter {
  book: string;
  chapter: number;
  user_email: string;
  day: string;
  hours: number;
  segments: number;
}

export interface Progress {
  since: string | null;
  total_hours: number;
  total_chapters: number;
  users: { user_email: string; hours: number; chapters: number; segments: number }[];
  days: { day: string; hours: number; chapters: number }[];
  chapters: ProgressChapter[];
}

export interface MyFinished {
  email: string | null;
  accounts: string[];
  total_hours: number;
  total_chapters: number;
  days: {
    day: string;
    hours: number;
    chapters: { session_id: string; book: string; chapter: number; hours: number; segments: number }[];
  }[];
}

export interface FinishedChapter {
  book: string;
  chapter: number;
  /** Short name of the account that marked it finished. */
  by: string;
  /** Finished by the current account. */
  mine: boolean;
  /** "finished" = marked Fini; "in_progress" = started by another account. */
  state: "finished" | "in_progress";
  /** Last activity (ISO). */
  updated_at: string;
}
