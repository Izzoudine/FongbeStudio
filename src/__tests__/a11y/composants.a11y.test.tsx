// Tests d'accessibilité automatiques (axe-core via vitest-axe) sur les composants
// les plus utilisés. jsdom ne calcule pas les couleurs : la règle color-contrast est
// désactivée ici, les contrastes sont mesurés dans le navigateur (docs/accessibilite).
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { configureAxe } from "vitest-axe";
import { SegmentRow } from "@/components/SegmentRow";
import { Picker } from "@/components/Picker";
import { ToastProvider, useToast } from "@/components/Toast";
import { api } from "@/lib/api";

const axe = configureAxe({
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
  rules: { "color-contrast": { enabled: false } },
});

async function violations(container: Element) {
  const res = await axe(container);
  return res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/useRole", () => ({ useIsAdmin: () => false }));

beforeEach(() => {
  vi.spyOn(api, "getCatalog").mockResolvedValue([
    { code: "GEN", name: "Bǐbɛ́mɛ (Genèse)", chapters: 50, testament: "OT" },
    { code: "MAT", name: "Matie (Matthieu)", chapters: 28, testament: "NT" },
  ]);
  vi.spyOn(api, "getFinishedChapters").mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

describe("accessibilité — SegmentRow", () => {
  it("aucune violation WCAG A/AA, noms accessibles en français", async () => {
    const { container } = render(
      <SegmentRow
        segment={{ idx: 1, start_ms: 0, end_ms: 4200, text: "Mawu bló wɛ̌kɛ̀" }}
        onPlay={vi.fn()}
        onPlayFromEnd={vi.fn()}
        onTextChange={vi.fn()}
        onDelete={vi.fn()}
        onNudge={vi.fn()}
        onEndAtCursor={vi.fn()}
      />,
    );
    expect(await violations(container)).toEqual([]);
    expect(screen.getByRole("textbox", { name: "Texte du segment 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Supprimer le segment 1" })).toBeInTheDocument();
  });
});

describe("accessibilité — Picker", () => {
  it("aucune violation ; les listes portent leur libellé visible (WCAG 2.5.3)", async () => {
    const { container } = render(<Picker />);
    const livre = await screen.findByRole("combobox", { name: /^Livre/ });
    expect(livre).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Chapitre" })).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });
});

function Trigger() {
  const { push } = useToast();
  return (
    <>
      <button type="button" onClick={() => push("Segment créé", "ok")}>ok</button>
      <button type="button" onClick={() => push("Chevauche le segment suivant", "err")}>err</button>
    </>
  );
}

describe("accessibilité — Toast", () => {
  it("aucune violation avec des notifications affichées", async () => {
    const { container } = render(<ToastProvider><Trigger /></ToastProvider>);
    act(() => { fireEvent.click(screen.getByText("ok")); fireEvent.click(screen.getByText("err")); });
    expect(screen.getByRole("status")).toHaveTextContent("Segment créé");
    expect(screen.getByRole("alert")).toHaveTextContent("Chevauche le segment suivant");
    expect(await violations(container)).toEqual([]);
  });
});
