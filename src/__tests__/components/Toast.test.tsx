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

  it("useToast throws when used outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Trigger text="x" />)).toThrow(/useToast must be used within/);
    spy.mockRestore();
  });
});
