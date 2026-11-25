import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SegmentRow } from "@/components/SegmentRow";

const base = { idx: 1, start_ms: 0, end_ms: 3500, text: "bonjour" };

describe("<SegmentRow />", () => {
  it("renders the index, time range and text", () => {
    render(
      <SegmentRow
        segment={base}
        onPlay={vi.fn()}
        onTextChange={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByTestId("segment-index")).toHaveTextContent("#001");
    expect(screen.getByRole("button", { name: /0:00\.000.*0:03\.500/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Texte du segment 1")).toHaveValue("bonjour");
  });

  it("shows the segment duration (end - start)", () => {
    render(
      <SegmentRow
        segment={{ idx: 2, start_ms: 1000, end_ms: 3500, text: "" }}
        onPlay={vi.fn()}
        onTextChange={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByTestId("segment-duration")).toHaveTextContent("2.500 s");
  });

  it("fires onPlay when the time range is clicked", async () => {
    const onPlay = vi.fn();
    render(
      <SegmentRow segment={base} onPlay={onPlay} onTextChange={vi.fn()} onDelete={vi.fn()} />
    );
    await userEvent.click(screen.getByRole("button", { name: /0:00\.000/ }));
    expect(onPlay).toHaveBeenCalledWith(base);
  });

  it("fires onTextChange as the user types", async () => {
    const onTextChange = vi.fn();
    render(
      <SegmentRow
        segment={{ ...base, text: "" }}
        onPlay={vi.fn()}
        onTextChange={onTextChange}
        onDelete={vi.fn()}
      />
    );
    await userEvent.type(screen.getByLabelText("Texte du segment 1"), "ab");
    expect(onTextChange).toHaveBeenCalledTimes(2);
    expect(onTextChange).toHaveBeenLastCalledWith("b");
  });

  it("fires onDelete when the × button is clicked", async () => {
    const onDelete = vi.fn();
    render(
      <SegmentRow segment={base} onPlay={vi.fn()} onTextChange={vi.fn()} onDelete={onDelete} />
    );
    await userEvent.click(screen.getByLabelText("Supprimer le segment 1"));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("hides the adjust buttons when no onNudge is given", () => {
    render(<SegmentRow segment={base} onPlay={vi.fn()} onTextChange={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByTestId("segment-adjust")).toBeNull();
  });

  it("nudges start/end by the configured step and sets the end at the cursor", async () => {
    const onNudge = vi.fn();
    const onEndAtCursor = vi.fn();
    render(
      <SegmentRow
        segment={base}
        onPlay={vi.fn()}
        onTextChange={vi.fn()}
        onDelete={vi.fn()}
        onNudge={onNudge}
        onEndAtCursor={onEndAtCursor}
        nudgeMs={200}
      />
    );
    await userEvent.click(screen.getByLabelText("début plus tôt"));
    await userEvent.click(screen.getByLabelText("début plus tard"));
    await userEvent.click(screen.getByLabelText("fin plus tôt"));
    await userEvent.click(screen.getByLabelText("fin plus tard"));
    await userEvent.click(screen.getByLabelText("fin au curseur"));
    expect(onNudge.mock.calls).toEqual([
      ["start", -200],
      ["start", 200],
      ["end", -200],
      ["end", 200],
    ]);
    expect(onEndAtCursor).toHaveBeenCalledOnce();
  });

  it("start time plays the segment, end time plays from the end", async () => {
    const onPlay = vi.fn();
    const onPlayFromEnd = vi.fn();
    render(
      <SegmentRow segment={base} onPlay={onPlay} onPlayFromEnd={onPlayFromEnd} onTextChange={vi.fn()} onDelete={vi.fn()} />
    );
    await userEvent.click(screen.getByLabelText("lire depuis le début"));
    await userEvent.click(screen.getByLabelText("lire depuis la fin"));
    expect(onPlay).toHaveBeenCalledWith(base);
    expect(onPlayFromEnd).toHaveBeenCalledWith(base);
  });
});
