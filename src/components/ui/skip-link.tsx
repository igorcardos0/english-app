/** "Pular para o conteúdo" (componentes.md › SkipLink): 1º foco da página, visível só com foco. */
export function SkipLink({ targetId = "conteudo" }: { targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className={
        "sr-only rounded-(--bt-button-radius) border-pixel border-(--bt-button-primary-border) bg-(--bt-button-primary-bg) px-5 py-3 type-button text-(--bt-button-primary-fg) no-underline shadow-(--bt-button-primary-shadow) " +
        "focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-(--bt-z-tooltip)"
      }
    >
      Pular para o conteúdo
    </a>
  );
}
