import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Picker } from "@/components/Picker";
import { api } from "@/lib/api";
import type { CatalogEntry } from "@/lib/types";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

let isAdminMock: boolean | null = false;
vi.mock("@/hooks/useRole", () => ({ useIsAdmin: () => isAdminMock }));

const sampleCatalog: CatalogEntry[] = [
  { code: "GEN", name: "Bǐbɛ́mɛ (Genèse)", chapters: 50, testament: "OT" },
  { code: "EXO", name: "Tíntɔ́n (Exode)", chapters: 40, testament: "OT" },
  { code: "MAT", name: "Matie (Matthieu)", chapters: 28, testament: "NT" },
  { code: "REV", name: "Nǔɖexlɛ́mɛ (Apocalypse)", chapters: 22, testament: "NT" },
];

beforeEach(() => {
  pushMock.mockReset();
  vi.spyOn(api, "getCatalog").mockResolvedValue(sampleCatalog);
  vi.spyOn(api, "getFinishedChapters").mockResolvedValue([]);
  isAdminMock = false;
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("<Picker />", () => {
  it("shows only OT books initially, switches to NT on tab click", async () => {
    render(<Picker />);
    const bookSelect = await screen.findByLabelText(/^Livre/);
    await waitFor(() => {
      const opts = [...bookSelect.querySelectorAll("option")].map((o) => o.value);
      expect(opts).toEqual(["GEN", "EXO"]);
    });

    await userEvent.click(screen.getByRole("tab", { name: /Nouveau Testament/ }));
    await waitFor(() => {
      const opts = [...bookSelect.querySelectorAll("option")].map((o) => o.value);
      expect(opts).toEqual(["MAT", "REV"]);
    });
  });

  it("resets chapter to 1 when the book changes", async () => {
    render(<Picker />);
    const bookSelect = await screen.findByLabelText(/^Livre/) as HTMLSelectElement;
    await waitFor(() => expect(bookSelect.value).toBe("GEN"));

    const chapterSelect = screen.getByLabelText("Chapitre") as HTMLSelectElement;
    await userEvent.selectOptions(chapterSelect, "5");
    expect(chapterSelect.value).toBe("5");

    await userEvent.selectOptions(bookSelect, "EXO");
    await waitFor(() => expect(chapterSelect.value).toBe("1"));
  });

  it("populates the chapter select with the book's chapter count", async () => {
    render(<Picker />);
    await screen.findByLabelText(/^Livre/);
    const chapterSelect = screen.getByLabelText("Chapitre") as HTMLSelectElement;
    await waitFor(() => {
      expect(chapterSelect.querySelectorAll("option")).toHaveLength(50);
    });
  });

  it("creates a session and navigates to the editor when open is clicked", async () => {
    vi.spyOn(api, "getChapter").mockResolvedValue({
      status: "warming", book: "GEN", chapter: 1,
    });
    vi.spyOn(api, "getChapterStatus").mockResolvedValue({
      status: "ready", error: null, title: "Bǐbɛ́mɛ 1",
    });
    vi.spyOn(api, "createSession").mockResolvedValue({
      id: "abc123", book: "GEN", chapter: 1, status: "active",
      created_at: "x", updated_at: "x", user_email: null,
    });

    render(<Picker />);
    await screen.findByLabelText(/^Livre/);

    await userEvent.click(screen.getByRole("button", { name: /Ouvrir l'éditeur/ }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/editor/abc123"));
  });

  it("shows an error when the catalog fails to load", async () => {
    vi.spyOn(api, "getCatalog").mockRejectedValue(new Error("network down"));
    render(<Picker />);
    await waitFor(() =>
      expect(screen.getByText(/Catalogue indisponible.*network down/)).toBeInTheDocument()
    );
  });

  it("surfaces a chapter warming failure as an error message", async () => {
    vi.spyOn(api, "getChapter").mockResolvedValue({
      status: "warming", book: "GEN", chapter: 1,
    });
    vi.spyOn(api, "getChapterStatus").mockResolvedValue({
      status: "failed", error: "bible.com down", title: null,
    });

    render(<Picker />);
    await screen.findByLabelText(/^Livre/);
    await userEvent.click(screen.getByRole("button", { name: /Ouvrir l'éditeur/ }));

    await waitFor(() =>
      expect(screen.getByText(/Erreur.*bible\.com down/)).toBeInTheDocument()
    );
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("marks a chapter finished by someone else without blocking it", async () => {
    vi.spyOn(api, "getFinishedChapters").mockResolvedValue([
      { book: "GEN", chapter: 1, by: "transcriptor2", mine: false, state: "finished", updated_at: "2026-09-29T10:00:00+00:00" },
    ]);
    render(<Picker />);
    expect(await screen.findByTestId("finished-note")).toHaveTextContent("Déjà fait par transcriptor2");
    expect(screen.getByRole("button", { name: /Ouvrir l'éditeur/ })).toBeEnabled();
    const opt = [...(await screen.findByLabelText("Chapitre")).querySelectorAll("option")][0];
    expect(opt.textContent).toContain("✅");
  });

  it("still lets the author reopen a chapter they finished", async () => {
    vi.spyOn(api, "getFinishedChapters").mockResolvedValue([
      { book: "GEN", chapter: 1, by: "moi", mine: true, state: "finished", updated_at: "2026-09-29T10:00:00+00:00" },
    ]);
    render(<Picker />);
    expect(await screen.findByTestId("finished-note")).toHaveTextContent("Tu as déjà fini ce chapitre");
    expect(screen.getByRole("button", { name: /Ouvrir l'éditeur/ })).toBeEnabled();
  });

  it("shows a chapter another account is working on, without blocking it", async () => {
    vi.spyOn(api, "getFinishedChapters").mockResolvedValue([
      { book: "GEN", chapter: 1, by: "transciptor", mine: false, state: "in_progress", updated_at: new Date().toISOString() },
    ]);
    render(<Picker />);
    expect(await screen.findByTestId("finished-note")).toHaveTextContent("En cours chez transciptor");
    expect(screen.getByRole("button", { name: /Ouvrir l'éditeur/ })).toBeEnabled();
    const opt = [...(await screen.findByLabelText("Chapitre")).querySelectorAll("option")][0];
    expect(opt.textContent).toContain("🟡");
  });
});
