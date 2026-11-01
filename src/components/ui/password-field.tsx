"use client";

import { useState } from "react";

import { IconButton } from "./icon-button";
import { TextField, type TextFieldProps } from "./text-field";

export type PasswordFieldProps = Omit<
  TextFieldProps,
  "type" | "endAdornment" | "autoComplete" | "showCounter"
> & {
  /** `current-password` (entrar, reautenticar) ou `new-password` (cadastro, redefinir). */
  autoComplete: "current-password" | "new-password";
};

/**
 * Senha com mostrar/ocultar (componentes.md › PasswordField). Permite colar e gerenciador de senhas (A15):
 * nada de `onPaste` bloqueando, `autoComplete` correto, `spellCheck` desligado.
 */
export function PasswordField({ autoComplete, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      autoComplete={autoComplete}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      endAdornment={
        <IconButton
          label={visible ? "Ocultar senha" : "Mostrar senha"}
          glyph={visible ? "eye-off" : "eye"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        />
      }
    />
  );
}
