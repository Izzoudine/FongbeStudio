import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { InProgressSessions } from "@/components/InProgressSessions";
import { api } from "@/lib/api";
import type { SessionSummary } from "@/lib/types";

beforeEach(() => {});
afterEach(() => {
  vi.restoreAllMocks();
});

function _row(over: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: "sess-1",
    book: "GEN",
    chapter: 1,
    status: "active",
    created_at: "2026-05-01T10:00:00Z",
    updated_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    segment_count: 3,
    ...over,
  };
}

describe("<InProgressSessions />", () => {
  it("renders nothing while loading", () => {
    let _resolve: (v: SessionSummary[]) => void = () => {};
    vi.spyOn(api, "listSessions").mockReturnValue(
      new Promise<SessionSummary[]>((res) => {
        _resolve = res;
      })
    );
    const { container } = render(<InProgressSessions />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing when the list is empty (clean UI for first-time users)", async () => {
    vi.spyOn(api, "listSessions").mockResolvedValue([]);
    const { container } = render(<InProgressSessions />);
    // Wait for the promise to resolve; component should still render nothing.
    await waitFor(() => {
      expect(api.listSessions).toHaveBeenCalled();
    });
    expect(container.firstChild).toBeNull();
  });

  it("lists active sessions with book + chapter + segment count", async () => {
    vi.spyOn(api, "listSessions").mockResolvedValue([
      _row({ id: "a", book: "GEN", chapter: 1, segment_count: 3 }),
      _row({ id: "b", book: "MAT", chapter: 5, segment_count: 12 }),
    ]);
    render(<InProgressSessions />);

    const items = await screen.findAllByTestId("resume-session");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("GEN");
    expect(items[0]).toHaveTextContent("chapitre 1");
    expect(items[0]).toHaveTextContent("3 segments");
    expect(items[1]).toHaveTextContent("MAT");
    expect(items[1]).toHaveTextContent("chapitre 5");
    expect(items[1]).toHaveTextContent("12 segments");
  });

  it("links each entry to /editor/{session_id}", async () => {
    vi.spyOn(api, "listSessions").mockResolvedValue([
      _row({ id: "abc-123" }),
    ]);
    render(<InProgressSessions />);
    const link = await screen.findByTestId("resume-session");
    expect(link).toHaveAttribute("href", "/editor/abc-123");
  });

  it("uses singular form when there is exactly 1 segment", async () => {
    vi.spyOn(api, "listSessions").mockResolvedValue([
      _row({ id: "single", segment_count: 1 }),
    ]);
    render(<InProgressSessions />);
    const link = await screen.findByTestId("resume-session");
    // "1 segment" — no trailing 's'.
    expect(link.textContent).toMatch(/1 segment(?!s)/);
  });

  it("displays the count in the section heading", async () => {
    vi.spyOn(api, "listSessions").mockResolvedValue([
      _row({ id: "a" }),
      _row({ id: "b" }),
      _row({ id: "c" }),
    ]);
    render(<InProgressSessions />);
    await screen.findAllByTestId("resume-session");
    const section = screen.getByTestId("in-progress-sessions");
    expect(section).toHaveTextContent("(3)");
  });

  it("groups exported chapters separately and badges them, but still links to the editor", async () => {
    vi.spyOn(api, "listSessions").mockResolvedValue([
      _row({ id: "wip", book: "GEN", chapter: 1, status: "active" }),
      _row({ id: "done", book: "MAT", chapter: 5, status: "exported" }),
    ]);
    render(<InProgressSessions />);

    const items = await screen.findAllByTestId("resume-session");
    expect(items).toHaveLength(2);

    const section = screen.getByTestId("in-progress-sessions");
    expect(section).toHaveTextContent("En cours (1)");
    expect(section).toHaveTextContent("Exportés (1)");
    // The exported chapter is still re-openable from history.
    expect(screen.getByText("exporté")).toBeInTheDocument();
    const doneLink = items.find((i) => i.getAttribute("href") === "/editor/done");
    expect(doneLink).toBeDefined();
  });

  it("surfaces an error message when the list cannot be fetched", async () => {
    vi.spyOn(api, "listSessions").mockRejectedValue(new Error("boom"));
    render(<InProgressSessions />);
    expect(await screen.findByText(/boom/)).toBeInTheDocument();
  });
});
