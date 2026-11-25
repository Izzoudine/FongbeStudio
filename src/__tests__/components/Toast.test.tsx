import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider, useToast } from "@/components/Toast";

function Trigger({ text, level }: { text: string; level?: "ok" | "err" | "info" }) {
  const { push } = useToast();
  return (
    <button type="button" onClick={() => push(text, level)}>
      show
    </button>
  );
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("<ToastProvider />", () => {
  it("renders nothing when no push() has been called", () => {
    render(<ToastProvider><Trigger text="hi" /></ToastProvider>);
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("renders a toast after push() and auto-dismisses after ~2.4s", () => {
    render(<ToastProvider><Trigger text="hello" level="ok" /></ToastProvider>);

    fireEvent.click(screen.getByText("show"));
    const toast = screen.getByTestId("toast");
    expect(toast).toHaveTextContent("hello");
    expect(toast.className).toContain("border-ok");

    act(() => { vi.advanceTimersByTime(2500); });
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });

  it("stacks multiple toasts simultaneously", () => {
    render(
      <ToastProvider>
        <Trigger text="one" />
        <Trigger text="two" />
      </ToastProvider>
    );

    const [first, second] = screen.getAllByText("show");
    fireEvent.click(first);
    fireEvent.click(second);
    expect(screen.getAllByTestId("toast")).toHaveLength(2);
  });

  it("uses the err border class for level=err", () => {
    render(<ToastProvider><Trigger text="boom" level="err" /></ToastProvider>);
    fireEvent.click(screen.getByText("show"));
    expect(screen.getByTestId("toast").className).toContain("border-err");
  });

  it("annonce les messages dans des zones live présentes dès le départ (WCAG 4.1.3)", () => {
    render(
      <ToastProvider>
        <Trigger text="Segment créé" level="ok" />
        <Trigger text="Chevauche le segment suivant" level="err" />
      </ToastProvider>
    );
    const polite = screen.getByRole("status");
    const alert = screen.getByRole("alert");
    expect(polite).toHaveAttribute("aria-live", "polite");
    expect(alert).toHaveAttribute("aria-live", "assertive");
    expect(polite).toBeEmptyDOMElement();

    const [ok, err] = screen.getAllByText("show");
    fireEvent.click(ok);
    expect(polite).toHaveTextContent("Segment créé");
    fireEvent.click(err);
    expect(alert).toHaveTextContent("Chevauche le segment suivant");
    // the visual stack is hidden from screen readers so nothing is read twice
    expect(screen.getAllByTestId("toast")[0].parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("useToast throws when used outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Trigger text="x" />)).toThrow(/useToast must be used within/);
    spy.mockRestore();
  });
});
