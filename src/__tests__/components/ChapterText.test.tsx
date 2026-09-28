import { beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChapterText, nextTextStart } from "@/components/ChapterText";
import { locateProgress } from "@/lib/format";

const text = "Mawu dá jiwu. Ayikúngban ma ɖó wuntun. Mawu ɖɔ.";
// "Mawu ɖɔ." appears twice: the first one is at offset 0.
const repeated = "Mawu ɖɔ. Nǔ bǐ jɛ. Mawu ɖɔ. É vɔ.";

describe("locateProgress", () => {
  it("is null when nothing matches", () => {
    expect(locateProgress(text, [])).toBeNull();
    expect(locateProgress(text, ["absent", "  "])).toBeNull();
  });

  it("takes the FIRST occurrence after the previous segment, not the last one", () => {
    // Only the first sentence is done: it must point at the first "Mawu ɖɔ.",
    // not the identical one further down.
    expect(locateProgress(repeated, ["Mawu ɖɔ."])).toEqual({ lastStart: 0, lastEnd: 8 });
  });

  it("follows the segments in order through a repeated sentence", () => {
    const loc = locateProgress(repeated, ["Mawu ɖɔ.", "Nǔ bǐ jɛ.", "Mawu ɖɔ."]);
    expect(loc).toEqual({ lastStart: repeated.lastIndexOf("Mawu ɖɔ."), lastEnd: repeated.lastIndexOf("Mawu ɖɔ.") + 8 });
  });

  it("skips a segment whose text no longer matches and keeps going", () => {
    const loc = locateProgress(text, ["Mawu dá jiwu.", "texte retouché", "Mawu ɖɔ."]);
    expect(text.slice(loc!.lastStart, loc!.lastEnd)).toBe("Mawu ɖɔ.");
  });
});

describe("nextTextStart", () => {
  it("is 0 when nothing is attributed yet", () => {
    expect(nextTextStart(text, [])).toBe(0);
  });
  it("points right after the last segment's text", () => {
    expect(nextTextStart(text, ["Mawu dá jiwu."])).toBe("Mawu dá jiwu.".length);
  });
  it("does not jump to a later duplicate", () => {
    expect(nextTextStart(repeated, ["Mawu ɖɔ."])).toBe(8);
  });
});

describe("<ChapterText />", () => {
  // jsdom has no layout, so no scrollIntoView (every real browser has it).
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("dims the text already attributed and highlights the last passage", () => {
    render(<ChapterText text={text} segmentTexts={["Mawu dá jiwu.", "Ayikúngban ma ɖó wuntun."]} />);
    expect(screen.getByTestId("done-text")).toHaveTextContent("Mawu dá jiwu.");
    expect(screen.getByTestId("resume-mark")).toHaveTextContent("Ayikúngban ma ɖó wuntun.");
  });

  it("highlights the first of two identical sentences when only it is done", () => {
    render(<ChapterText text={repeated} segmentTexts={["Mawu ɖɔ."]} />);
    expect(screen.getByTestId("done-text")).toHaveTextContent("");
    expect(screen.getByTestId("resume-mark")).toHaveTextContent("Mawu ɖɔ.");
  });
});
