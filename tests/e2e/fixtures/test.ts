import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Page,
  type TestInfo,
} from "@playwright/test";

import { authenticate } from "./auth";
import { HAS_LOCAL_SUPABASE, HAS_SECRET_KEY, SKIP_REASON } from "./env";
import {
  createAdmin,
  createStudent,
  deleteUser,
  type Admin,
  type NewStudentOptions,
  type Student,
} from "./supabase";

/**
 * `test` comum de todas as specs:
 *  - `cspGuard` (automático, SR-FE-65): qualquer `securitypolicyviolation` ou erro de CSP no console, em qualquer página
 *    de qualquer contexto aberto pelo teste, falha o teste;
 *  - `accounts`: cria alunos e admins (aal2) no Supabase local e os apaga no fim (fatores MFA inclusive);
 *  - `signIn`: põe a sessão de um aluno no contexto padrão (sem passar pela UI);
 *  - `openAs`: abre outro aparelho (contexto novo, com o guarda de CSP) já logado como alguém, ou anônimo.
 */
type CspViolations = string[];

async function installCspGuard(context: BrowserContext, violations: CspViolations) {
  await context.exposeBinding("__bitReportCspViolation", (_source, detail: string) => {
    violations.push(detail);
  });
  await context.addInitScript(() => {
    document.addEventListener(
      "securitypolicyviolation",
      (event) => {
        const report = (window as unknown as { __bitReportCspViolation?: (d: string) => void })
          .__bitReportCspViolation;
        void report?.(`${event.violatedDirective} ${event.blockedURI} @ ${event.documentURI}`);
      },
      true,
    );
  });
  context.on("console", (message) => {
    if (message.type() === "error" && /content.security.policy/i.test(message.text())) {
      violations.push(`console: ${message.text()}`);
    }
  });
}

export type Accounts = {
  student(options?: NewStudentOptions): Promise<Student>;
  admin(label?: string): Promise<Admin>;
};

type Fixtures = {
  cspViolations: CspViolations;
  cspGuard: void;
  accounts: Accounts;
  signIn(user: Pick<Student, "session">): Promise<void>;
  openAs(user: Pick<Student, "session"> | null): Promise<Page>;
};

export const test = base.extend<Fixtures>({
  cspViolations: async ({}, provide) => {
    await provide([]);
  },
  cspGuard: [
    async ({ context, cspViolations }, provide) => {
      await installCspGuard(context, cspViolations);
      await provide();
      expect(cspViolations, "violações de CSP (SR-FE-65)").toEqual([]);
    },
    { auto: true },
  ],
  accounts: async ({}, provide) => {
    const created: string[] = [];
    await provide({
      async student(options) {
        test.skip(!HAS_LOCAL_SUPABASE, SKIP_REASON);
        const student = await createStudent(options);
        created.push(student.id);
        return student;
      },
      async admin(label) {
        test.skip(!HAS_LOCAL_SUPABASE || !HAS_SECRET_KEY, SKIP_REASON);
        const admin = await createAdmin(label);
        created.push(admin.id);
        return admin;
      },
    });
    // Sem secret key não há como apagar pela Admin API: os usuários ficam no banco local até o próximo `pnpm db:reset`.
    if (!HAS_SECRET_KEY) return;
    for (const id of created) await deleteUser(id);
  },
  signIn: async ({ context, baseURL }, provide) => {
    await provide((user) => authenticate(context, user.session, baseURL ?? ""));
  },
  openAs: async ({ browser, baseURL, cspViolations }, provide, testInfo) => {
    const contexts: BrowserContext[] = [];
    await provide(async (user) => {
      const context = await newDevice(browser, testInfo.project.use);
      contexts.push(context);
      await installCspGuard(context, cspViolations);
      if (user) await authenticate(context, user.session, baseURL ?? "");
      return context.newPage();
    });
    for (const context of contexts) await context.close();
  },
});

/** Contexto novo com o mesmo aparelho do projeto (viewport, user agent, toque, idioma, fuso). */
function newDevice(browser: Browser, use: TestInfo["project"]["use"]) {
  return browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport,
    userAgent: use.userAgent,
    deviceScaleFactor: use.deviceScaleFactor,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    locale: use.locale,
    timezoneId: use.timezoneId,
  });
}

export { expect };
