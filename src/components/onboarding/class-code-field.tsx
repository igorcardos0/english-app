"use client";

import { TextField } from "@/components/ui/text-field";
import { normalizeClassCode } from "@/lib/classes/schema";

/**
 * ClassCodeField (componentes.md): um único input `AAAA-9A9`, `typography.number`, maiúsculas, hífen automático
 * depois de 4 caracteres; aceita colar com/sem hífen, minúsculas e espaços (normaliza). Criado aqui (O1-FE-01.3)
 * porque o design system ainda não tinha o componente. Sem `maxLength` no input: colar " raio-7k2 " ainda cabe
 * (a normalização já corta no tamanho do código).
 */
export function ClassCodeField({
  value,
  onValueChange,
  error,
  readOnly,
  name = "code",
}: {
  value: string;
  onValueChange: (value: string) => void;
  error?: string | null;
  readOnly?: boolean;
  name?: string;
}) {
  return (
    <TextField
      label="Código da turma"
      help="Exemplo: RAIO-7K2"
      name={name}
      value={value}
      onChange={(event) => onValueChange(normalizeClassCode(event.target.value))}
      error={error}
      readOnly={readOnly}
      placeholder="____-___"
      inputMode="text"
      autoCapitalize="characters"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      className="[&_input]:type-number [&_input]:tracking-widest"
    />
  );
}
