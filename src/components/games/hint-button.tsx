import { Button } from "@/components/ui/button";

export type HintButtonProps = {
  remaining: number;
  onUse(): void;
  disabled?: boolean;
  className?: string;
};

/** Botão de dica (contrato O2-FE-02 §7.1; README › Dica): "Dica {k}" ou "Sem dicas" desativado. */
export function HintButton({ remaining, onUse, disabled = false, className }: HintButtonProps) {
  const left = Number.isFinite(remaining) ? Math.max(0, Math.floor(remaining)) : 0;
  const exhausted = left === 0;
  return (
    <Button
      variant="secondary"
      iconStart="lightbulb"
      onClick={onUse}
      disabled={disabled || exhausted}
      className={className}
    >
      {exhausted ? "Sem dicas" : `Dica ${left}`}
    </Button>
  );
}
