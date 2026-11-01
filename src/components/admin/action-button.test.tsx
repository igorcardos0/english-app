import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { personActionRules } from "@/lib/admin/rules";

import { ActionButton } from "./action-button";

describe("ActionButton + regras 'própria conta' / 'outro admin'", () => {
  it("disables the action on the own account and explains why, close by", () => {
    const rules = personActionRules({
      selfId: "me",
      targetId: "me",
      targetRole: "admin",
      hasClass: true,
      suspended: false,
      banned: false,
    });
    render(<ActionButton label="Banir" rule={rules.ban} onClick={() => {}} />);
    const button = screen.getByRole("button", { name: "Banir" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Você não pode fazer isso com a sua própria conta.");
  });

  it("disables suspend on another admin with TARGET_IS_ADMIN microcopy", () => {
    const rules = personActionRules({
      selfId: "me",
      targetId: "other",
      targetRole: "admin",
      hasClass: true,
      suspended: false,
      banned: false,
    });
    render(<ActionButton label="Suspender chat" rule={rules.suspend} onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "Suspender chat" })).toHaveAccessibleDescription(
      "Não é possível banir ou suspender um administrador.",
    );
  });

  it("keeps enabled actions without description", () => {
    render(
      <ActionButton
        label="Mover de turma"
        rule={{ enabled: true, reason: null }}
        onClick={() => {}}
      />,
    );
    const button = screen.getByRole("button", { name: "Mover de turma" });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute("aria-describedby");
  });
});
