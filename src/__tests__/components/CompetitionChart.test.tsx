import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CompetitionChart, type ChartPlayer } from "@/components/CompetitionChart";
import type { ActivityDay } from "@/lib/types";

const players: ChartPlayer[] = [
  { email: "a@x.com", label: "a", color: "#f59e0b" },
  { email: "b@x.com", label: "b", color: "#3b82f6" },
];

const days: ActivityDay[] = [
  {
    day: "2026-06-11",
    transcribers: [
      { user_email: "a@x.com", segments: 10, chapters: 1, books: 1 },
      { user_email: "b@x.com", segments: 4, chapters: 1, books: 1 },
    ],
  },
];

describe("<CompetitionChart />", () => {
  it("renders a placeholder when there is no data", () => {
    render(<CompetitionChart days={[]} players={players} />);
    expect(screen.getByText(/Pas encore de données/i)).toBeInTheDocument();
  });

  it("draws one bar per (day × player) and a legend entry per player", () => {
    const { container } = render(<CompetitionChart days={days} players={players} />);
    // 2 players × 1 day = 2 bars
    expect(container.querySelectorAll("rect")).toHaveLength(2);
    // legend shows both labels (also appear via value labels, so scope to legend)
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(screen.getByText("b")).toBeInTheDocument();
    // value labels for the non-zero segments ("10" also appears as the y-axis max)
    expect(screen.getAllByText("10").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("4")).toBeInTheDocument();
  });
});
