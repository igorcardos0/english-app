/**
 * Ponto único de importação do Zod no app: `import { z } from "@/lib/zod"` (em `src/lib/env.ts`, `./zod.ts`).
 *
 * `jitless: true` desliga o compilador JIT do Zod 4. Sem isso, o Zod testa `new Function("")` ao criar o primeiro
 * `z.object()`: a CSP com nonce (sem `'unsafe-eval'`, SR-FE-57/69) bloqueia a sonda e o navegador registra uma
 * violação `script-src eval` em toda página com formulário — o que quebra a fixture de CSP do E2E (SR-FE-65).
 * A configuração precisa rodar ANTES de qualquer schema ser construído; por isso todo módulo que cria schema
 * importa daqui (o teste `zod.test.ts` impede `import { z } from "zod"` direto em `src/`).
 *
 * Módulo puro, sem alias `@/`: também é carregado pelo `next.config.ts` (via `src/lib/env.ts`).
 */
import { z } from "zod";

z.config({ jitless: true });

export { z };
