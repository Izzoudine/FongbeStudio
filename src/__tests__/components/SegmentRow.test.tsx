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
    expect(screen.getByLabelText("segment-index")).toHaveTextContent("#001");
    expect(screen.getByRole("button", { name: /0:00\.000.*0:03\.500/ })).toBeInTheDocument();
    expect(screen.getByLabelText("segment-1-text")).toHaveValue("bonjour");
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
    expect(screen.getByLabelText("segment-duration")).toHaveTextContent("2.500 s");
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
    await userEvent.type(screen.getByLabelText("segment-1-text"), "ab");
    expect(onTextChange).toHaveBeenCalledTimes(2);
    expect(onTextChange).toHaveBeenLastCalledWith("b");
  });

  it("fires onDelete when the × button is clicked", async () => {
    const onDelete = vi.fn();
    render(
      <SegmentRow segment={base} onPlay={vi.fn()} onTextChange={vi.fn()} onDelete={onDelete} />
    );
    await userEvent.click(screen.getByLabelText("delete-segment"));
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
