import { beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChapterText, nextTextStart } from "@/components/ChapterText";

const text = "Mawu dá jiwu. Ayikúngban ma ɖó wuntun. Mawu ɖɔ.";

describe("nextTextStart", () => {
  it("is 0 when nothing is attributed yet or the text is not found", () => {
    expect(nextTextStart(text, null)).toBe(0);
    expect(nextTextStart(text, "absent")).toBe(0);
  });
  it("points right after the last segment's text", () => {
    expect(nextTextStart(text, "Mawu dá jiwu.")).toBe("Mawu dá jiwu.".length);
  });
});

describe("<ChapterText />", () => {
  // jsdom has no layout, so no scrollIntoView (every real browser has it).
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("dims the text already attributed and highlights the last passage", () => {
    render(<ChapterText text={text} resume="Ayikúngban ma ɖó wuntun." />);
    expect(screen.getByTestId("done-text")).toHaveTextContent("Mawu dá jiwu.");
    expect(screen.getByTestId("resume-mark")).toHaveTextContent("Ayikúngban ma ɖó wuntun.");
  });
});
