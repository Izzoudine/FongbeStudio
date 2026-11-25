import { useRef, useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFocusTrap } from "@/hooks/useFocusTrap";

function Harness() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open);
  return (
    <div>
      <button onClick={() => setOpen(true)}>Ouvrir</button>
      <button>Derrière</button>
      {open && (
        <div ref={ref} role="dialog" aria-modal="true">
          <button autoFocus>Premier</button>
          <button onClick={() => setOpen(false)}>Fermer</button>
        </div>
      )}
    </div>
  );
}

describe("useFocusTrap", () => {
  it("garde le focus dans le dialogue avec Tab et Maj+Tab", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByText("Ouvrir"));
    expect(screen.getByText("Premier")).toHaveFocus();

    await user.tab();
    expect(screen.getByText("Fermer")).toHaveFocus();
    await user.tab(); // dernier → revient au premier
    expect(screen.getByText("Premier")).toHaveFocus();
    await user.tab({ shift: true }); // premier → va au dernier
    expect(screen.getByText("Fermer")).toHaveFocus();
  });

  it("rend le focus à l'élément d'origine à la fermeture", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const ouvrir = screen.getByText("Ouvrir");
    await user.click(ouvrir);
    await user.click(screen.getByText("Fermer"));
    expect(ouvrir).toHaveFocus();
  });
});
