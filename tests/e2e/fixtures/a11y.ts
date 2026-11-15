import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Acessibilidade (RNF-09): axe-core 4.14 com as tags WCAG 2.0/2.1/2.2 A e AA; zero violações serious/critical.
 * Nenhuma regra é desligada de forma global. Uma exclusão aponta para UM elemento, tem justificativa e vira achado no
 * relatório (O4-QA-01.1 › Entregáveis 4).
 */
export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** As 2 larguras pedidas: celular (360 × 800) e desktop (1440 × 900). */
export const WIDTHS = [
  { name: "360", width: 360, height: 800 },
  { name: "1440", width: 1440, height: 900 },
] as const;

export type AxeExclusion = {
  /** Seletor de UM elemento (nunca uma regra inteira). */
  selector: string;
  /** Por que está fora (e o achado do relatório). */
  reason: string;
};

type Violation = { id: string; impact: string; help: string; targets: string[] };

/** Roda o axe na página como ela está e devolve só as violações serious/critical (com os alvos). */
export async function seriousViolations(
  page: Page,
  exclusions: readonly AxeExclusion[] = [],
): Promise<Violation[]> {
  let builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
  for (const exclusion of exclusions) builder = builder.exclude(exclusion.selector);
  const results = await builder.analyze();
  await test
    .info()
    .attach(`axe-${page.viewportSize()?.width ?? 0}-${new URL(page.url()).pathname}`, {
      body: JSON.stringify(results.violations, null, 2),
      contentType: "application/json",
    });
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      id: v.id,
      impact: v.impact ?? "",
      help: v.help,
      targets: v.nodes.map((n) => n.target.join(" ")),
    }));
}

/** Confere zero serious/critical na página atual. */
export async function expectNoSeriousViolations(
  page: Page,
  label: string,
  exclusions: readonly AxeExclusion[] = [],
) {
  const violations = await seriousViolations(page, exclusions);
  expect(violations, `axe serious/critical em ${label}`).toEqual([]);
}

/**
 * Para cada largura: muda o viewport, recarrega pelo `visit` (o layout de 1440 pode ser outro componente) e roda o
 * axe. `visit` deixa a página no estado a auditar e espera o conteúdo real (nunca o esqueleto de carregamento).
 */
export async function auditAtBothWidths(
  page: Page,
  label: string,
  visit: () => Promise<void>,
  exclusions: readonly AxeExclusion[] = [],
) {
  for (const size of WIDTHS) {
    await test.step(`${label} @ ${size.name} px`, async () => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await visit();
      // soft: a outra largura também é auditada e as duas aparecem no relatório.
      const violations = await seriousViolations(page, exclusions);
      expect.soft(violations, `axe serious/critical em ${label} @ ${size.name}`).toEqual([]);
    });
  }
}
