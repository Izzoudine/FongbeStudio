import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Analysis } from "@/components/Analysis";
import { api } from "@/lib/api";
import type { TestamentAnalysis } from "@/lib/types";

const otSample: TestamentAnalysis = {
  books: [
    { code: "GEN", name: "Bǐbɛ́mɛ", chapters_cached: 2, chapters_total: 50, audio_ms: 125000, text_chars: 4800 },
  ],
  total_chapters: 2,
  total_audio_ms: 125000,
  total_text_chars: 4800,
  unique_letter_count: 22,
  unique_letters: ["a", "b", "c", "e", "ɛ", "g", "i", "k", "m", "n"],
  top_chars: [["a", 1200], ["n", 830], ["ɛ", 420]],
  syllable_shapes: [["CV", 600], ["CṼ", 120], ["V", 40]],
  top_syllables: [["ma", 80], ["gbɛ", 45], ["kpan", 20]],
  nasal_vowels: [["an", 60], ["ɛn", 35], ["in", 25]],
  normalization: {
    already_nfc: true,
    has_tonal_marks: true,
    usable_directly: true,
    non_fongbe_letters: [],
    lookalikes: [],
    recommendations: ["Texte directement utilisable."],
  },
  sentence_length: {
    sentence_count: 320,
    mean: 12.4,
    median: 11,
    min: 1,
    max: 87,
    p90: 24,
    p99: 52,
    histogram: [
      { bucket: "1–5", count: 60 },
      { bucket: "6–10", count: 110 },
      { bucket: "11–20", count: 100 },
      { bucket: "21–30", count: 35 },
      { bucket: "31–50", count: 12 },
      { bucket: "51+", count: 3 },
    ],
  },
};

const ntSample: TestamentAnalysis = {
  ...otSample,
  books: [{ code: "MAT", name: "Matie", chapters_cached: 1, chapters_total: 28, audio_ms: 60000, text_chars: 2400 }],
  total_chapters: 1,
  total_audio_ms: 60000,
  total_text_chars: 2400,
  normalization: {
    already_nfc: false,
    has_tonal_marks: true,
    usable_directly: false,
    non_fongbe_letters: ["q"],
    lookalikes: [],
    recommendations: [
      "Appliquer la normalisation Unicode NFC avant l'entraînement.",
      "Filtrer ou translittérer les caractères non-fongbe: q",
    ],
  },
};

const idleWarm = {
  running: false,
  started_at: null,
  finished_at: null,
  total: 0,
  done: 0,
  failed: 0,
  current: null,
  recent_errors: [],
  remaining_if_started_now: 0,
};

beforeEach(() => {
  vi.spyOn(api, "getAnalysis").mockResolvedValue({ OT: otSample, NT: ntSample });
  vi.spyOn(api, "warmAllStatus").mockResolvedValue(idleWarm);
  vi.spyOn(api, "warmAll").mockResolvedValue({ running: true, message: "Warm started" });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("<Analysis />", () => {
  it("loads the OT analysis on mount and renders totals", async () => {
    render(<Analysis />);
    await waitFor(() => expect(screen.getByText("2")).toBeInTheDocument()); // total chapters
    // "2m 05s" appears both as total and in the one-book row — expect ≥1.
    expect(screen.getAllByText(/2m 05s|2m 5s/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("4 800").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("22")).toBeInTheDocument();                       // unique letters
  });

  it("switches to the NT analysis instantly without a second fetch", async () => {
    render(<Analysis />);
    await waitFor(() => screen.getByText("Bǐbɛ́mɛ"));

    const callsBefore = (api.getAnalysis as ReturnType<typeof vi.fn>).mock.calls.length;

    fireEvent.click(screen.getByRole("tab", { name: /Nouveau Testament/ }));

    await waitFor(() => expect(screen.getByText("Matie")).toBeInTheDocument());
    // Tab switch should be a pure useMemo swap — no new fetch.
    expect((api.getAnalysis as ReturnType<typeof vi.fn>).mock.calls.length).toBe(callsBefore);
  });

  it("renders the nasal-vowel rules with occurrence counts", async () => {
    render(<Analysis />);
    await waitFor(() => screen.getByText(/Règles de nasalisation/));
    // Find the "an" row by its example `san`
    expect(screen.getByText("san")).toBeInTheDocument();
    expect(screen.getByText("60")).toBeInTheDocument(); // occurrences of "an"
  });

  it("renders all six canonical syllable shapes in the patterns table", async () => {
    render(<Analysis />);
    await waitFor(() => screen.getByText(/Patrons syllabiques/));
    for (const shape of ["V", "Ṽ", "CV", "CṼ", "CCV", "CCṼ"]) {
      expect(screen.getAllByText(shape).length).toBeGreaterThan(0);
    }
  });

  it("shows 'directement utilisable' when the normalization passes", async () => {
    render(<Analysis />);
    await waitFor(() => expect(screen.getByText(/Utilisable tel quel/)).toBeInTheDocument());
    // Both "Déjà NFC" and "Utilisable tel quel" read "Oui" here.
    expect(screen.getAllByText("Oui").length).toBeGreaterThanOrEqual(2);
  });

  it("surfaces the lookalike-characters section when đ is present", async () => {
    const sample: TestamentAnalysis = {
      ...otSample,
      normalization: {
        ...otSample.normalization,
        lookalikes: ["đ"],
        usable_directly: false,
        recommendations: ["Remplacer les caractères sosies par leur équivalent FON13 (đ→ɖ)."],
      },
    };
    vi.spyOn(api, "getAnalysis").mockResolvedValue({ OT: sample, NT: ntSample });
    render(<Analysis />);
    await waitFor(() => expect(screen.getByText(/Caractères sosies/)).toBeInTheDocument());
    expect(screen.getByText("đ")).toBeInTheDocument();
  });

  it("surfaces non-fongbe letters and normalization warnings on NT", async () => {
    render(<Analysis />);
    await waitFor(() => screen.getByText("Bǐbɛ́mɛ"));

    fireEvent.click(screen.getByRole("tab", { name: /Nouveau Testament/ }));

    await waitFor(() =>
      expect(screen.getByText(/Lettres hors inventaire/)).toBeInTheDocument()
    );
    expect(screen.getByText("q")).toBeInTheDocument();
    expect(screen.getByText(/Normalisation requise/)).toBeInTheDocument();
  });

  it("shows an empty-state message when no chapters are cached", async () => {
    const empty: TestamentAnalysis = {
      ...otSample,
      books: [],
      total_chapters: 0,
      total_audio_ms: 0,
      total_text_chars: 0,
    };
    vi.spyOn(api, "getAnalysis").mockResolvedValue({ OT: empty, NT: empty });
    render(<Analysis />);
    await waitFor(() =>
      expect(screen.getByText(/Aucun chapitre de ce testament/)).toBeInTheDocument()
    );
  });

  it("displays the error message when the API rejects", async () => {
    vi.spyOn(api, "getAnalysis").mockRejectedValue(new Error("backend down"));
    render(<Analysis />);
    await waitFor(() => expect(screen.getByText("backend down")).toBeInTheDocument());
  });

  it("shows the 'corpus complet' banner when no chapters are missing", async () => {
    render(<Analysis />);
    await waitFor(() => expect(screen.getByTestId("warm-banner")).toBeInTheDocument());
    expect(screen.getByText(/Corpus complet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Lancer le scan/ })).not.toBeInTheDocument();
  });

  it("shows a start button when chapters are missing and kicks off the scan", async () => {
    vi.spyOn(api, "warmAllStatus").mockResolvedValue({
      ...idleWarm,
      remaining_if_started_now: 1182,
    });
    render(<Analysis />);
    const btn = await screen.findByRole("button", { name: /Lancer le scan/ });
    expect(screen.getByText(/1182 chapitre/)).toBeInTheDocument();

    fireEvent.click(btn);
    await waitFor(() => expect(api.warmAll).toHaveBeenCalled());
  });

  it("renders sentence-length stats: mean, median, max", async () => {
    render(<Analysis />);
    const card = await screen.findByTestId("sentence-length-card");
    // Mean uses fr-FR formatting (comma decimal): "12,4 mots"
    expect(card).toHaveTextContent(/12,4/);
    expect(card).toHaveTextContent(/mots/);
    // Median, min, max are integers in this fixture
    expect(card).toHaveTextContent("11");
    expect(card).toHaveTextContent("87"); // longest sentence
    expect(card).toHaveTextContent("1");  // shortest
    // Histogram buckets
    expect(card).toHaveTextContent("1–5");
    expect(card).toHaveTextContent("51+");
  });

  it("shows an empty-state message in the sentence card when no sentences", async () => {
    const sample: TestamentAnalysis = {
      ...otSample,
      sentence_length: {
        sentence_count: 0,
        mean: 0,
        median: 0,
        min: 0,
        max: 0,
        p90: 0,
        p99: 0,
        histogram: [],
      },
    };
    vi.spyOn(api, "getAnalysis").mockResolvedValue({ OT: sample, NT: ntSample });
    render(<Analysis />);
    const card = await screen.findByTestId("sentence-length-card");
    expect(card).toHaveTextContent(/Aucune phrase analysée/);
  });

  it("displays the live progress bar while warming is running", async () => {
    vi.spyOn(api, "warmAllStatus").mockResolvedValue({
      running: true,
      started_at: "2026-04-22T10:00:00Z",
      finished_at: null,
      total: 100,
      done: 25,
      failed: 1,
      current: "GEN/5",
      recent_errors: [],
      remaining_if_started_now: null,
    });
    render(<Analysis />);
    await waitFor(() => expect(screen.getByText(/Scan complet en cours/)).toBeInTheDocument());
    expect(screen.getByText(/26\/100 traités/)).toBeInTheDocument();
    expect(screen.getByText("GEN/5")).toBeInTheDocument();
    expect(screen.getByText(/1 échec/)).toBeInTheDocument();
  });
});
