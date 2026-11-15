/**
 * Fake mínimo do cliente Supabase para testes unitários (O4-QA-01.2). Não é importado pelo app.
 *
 * - `from(tabela)` devolve um query builder que aceita qualquer método encadeado (`select`, `eq`, `in`, `or`,
 *   `order`, `limit`, `maybeSingle`, `insert`, `update`, `delete`…), grava cada chamada em `queries` e, quando
 *   aguardado, responde com o que o `onQuery` devolver para aquela consulta (`{ data, error, count }`).
 * - `rpc(nome, args)` grava em `rpcCalls` e responde com o `onRpc`.
 * - O handler pode lançar (simula falha de rede) ou devolver `undefined` (= `{ data: null, error: null }`).
 *
 * As asserções dos testes olham a SAÍDA da função e os PARÂMETROS que importam (filtros por `user_id`/`room_id`,
 * `limit`, RPC e argumentos) com `opsOf()`/`findQueries()` — não só "o mock foi chamado".
 */

export type FakeError = { code?: string; message?: string; details?: string | null };

export type FakeResponse = {
  data?: unknown;
  error?: FakeError | null;
  count?: number | null;
};

export type FakeOp = { method: string; args: unknown[] };

export type FakeQuery = { table: string; ops: FakeOp[] };

export type FakeRpcCall = { name: string; args: unknown };

type Awaitable<T> = T | Promise<T>;

export type QueryHandler = (query: FakeQuery) => Awaitable<FakeResponse | undefined>;
export type RpcHandler = (name: string, args: unknown) => Awaitable<FakeResponse | undefined>;

export type FakeBuilder = PromiseLike<Required<FakeResponse>> & {
  readonly [method: string]: unknown;
};

export type FakeClient = {
  from: (table: string) => FakeBuilder;
  rpc: (name: string, args?: unknown) => FakeBuilder;
  auth: Record<string, unknown>;
};

export type SupabaseFake = {
  client: FakeClient;
  queries: FakeQuery[];
  rpcCalls: FakeRpcCall[];
  onQuery: (handler: QueryHandler) => void;
  onRpc: (handler: RpcHandler) => void;
  reset: () => void;
};

function normalize(response: FakeResponse | undefined): Required<FakeResponse> {
  return {
    data: response?.data ?? null,
    error: response?.error ?? null,
    count: response?.count ?? null,
  };
}

function makeBuilder(
  query: FakeQuery,
  resolve: (query: FakeQuery) => Awaitable<FakeResponse | undefined>,
): FakeBuilder {
  const target: Record<string, unknown> = {};
  const proxy: FakeBuilder = new Proxy(target, {
    get(_target, prop) {
      if (typeof prop === "symbol") return undefined;
      if (prop === "then") {
        return (
          onFulfilled?: (value: Required<FakeResponse>) => unknown,
          onRejected?: (reason: unknown) => unknown,
        ) =>
          Promise.resolve()
            .then(() => resolve(query))
            .then(normalize)
            .then(onFulfilled, onRejected);
      }
      return (...args: unknown[]) => {
        query.ops.push({ method: prop, args });
        return proxy;
      };
    },
  }) as FakeBuilder;
  return proxy;
}

export function createSupabaseFake(
  options: { onQuery?: QueryHandler; onRpc?: RpcHandler; auth?: Record<string, unknown> } = {},
): SupabaseFake {
  const queries: FakeQuery[] = [];
  const rpcCalls: FakeRpcCall[] = [];
  let queryHandler: QueryHandler = options.onQuery ?? (() => undefined);
  let rpcHandler: RpcHandler = options.onRpc ?? (() => undefined);

  const client: FakeClient = {
    from(table) {
      const query: FakeQuery = { table, ops: [] };
      queries.push(query);
      return makeBuilder(query, (q) => queryHandler(q));
    },
    rpc(name, args) {
      const call: FakeRpcCall = { name, args };
      rpcCalls.push(call);
      return makeBuilder({ table: `rpc:${name}`, ops: [] }, () => rpcHandler(name, args));
    },
    auth: options.auth ?? {},
  };

  return {
    client,
    queries,
    rpcCalls,
    onQuery: (handler) => {
      queryHandler = handler;
    },
    onRpc: (handler) => {
      rpcHandler = handler;
    },
    reset: () => {
      queries.length = 0;
      rpcCalls.length = 0;
      queryHandler = () => undefined;
      rpcHandler = () => undefined;
    },
  };
}

/** Operações de uma consulta como texto compacto: `eq(user_id,u1)`, `limit(50)`, `in(id,[a,b])`. */
export function opsOf(query: FakeQuery | undefined): string[] {
  return (query?.ops ?? []).map(
    (op) =>
      `${op.method}(${op.args
        .filter((arg) => arg !== undefined)
        .map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg)))
        .join(",")})`,
  );
}

/** Primeiro argumento de uma operação com aquele nome e coluna (ex.: valor do `eq("user_id", …)`). */
export function opValue(query: FakeQuery, method: string, column?: string): unknown {
  const op = query.ops.find(
    (candidate) =>
      candidate.method === method && (column === undefined || candidate.args[0] === column),
  );
  if (!op) return undefined;
  return column === undefined ? op.args[0] : op.args[1];
}

export function hasOp(query: FakeQuery, method: string, ...args: unknown[]): boolean {
  return query.ops.some(
    (op) =>
      op.method === method &&
      args.every((arg, index) => JSON.stringify(op.args[index]) === JSON.stringify(arg)),
  );
}

export function findQueries(fake: SupabaseFake, table: string): FakeQuery[] {
  return fake.queries.filter((query) => query.table === table);
}

/** Erro `P0001` com o código estável de docs/dados/erros.md. */
export function p0001(code: string, details: string | null = null): FakeError {
  return { code: "P0001", message: code, details };
}
