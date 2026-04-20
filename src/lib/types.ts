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
