// Validador JSON Schema ESTRITO do subconjunto de draft 2020-12 usado por content/schema.json (regra V01).
//
// Por que um validador próprio: zero dependências no repositório (o Ajv não está instalado e o briefing proíbe dependência nova).
// A equivalência com `ajv-cli@5.0.0 --spec=draft2020 --strict=true --all-errors` é demonstrada no relatório da O1-DA-02.2.
//
// Comportamento:
// - Palavra-chave desconhecida no schema = erro de compilação (como o `strictSchema` do Ajv). Anotações aceitas e ignoradas:
//   title, description, examples, $schema, $id. `$defs` é aceito como contêiner de definições.
// - `strictRequired`: todo nome em `required` precisa estar em `properties` do mesmo objeto.
// - `strictTypes` (versão simplificada): palavra-chave de um tipo (pattern, minItems, properties…) exige `type` com esse tipo
//   no mesmo objeto de schema.
// - `$ref` só para `#/$defs/<nome>`; em draft 2020 o `$ref` é aplicado junto com as palavras irmãs.
// - `pattern` compilado com a flag `u` (como o Ajv com `unicodeRegExp: true`, o padrão); `minLength`/`maxLength` em pontos de código.
// - Todos os erros são coletados (`allErrors`). O formato do erro segue o do Ajv: `instancePath` (JSON Pointer do dado),
//   `schemaPath`, `keyword` e `params`; `required`/`additionalProperties` apontam para o objeto, como no Ajv.

import { canonicalJson } from "./hash.ts";

export interface SchemaError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  params: Record<string, unknown>;
  message: string;
}

export class SchemaCompileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SchemaCompileError";
  }
}

type JsonType = "null" | "boolean" | "integer" | "number" | "string" | "array" | "object";

const JSON_TYPES: ReadonlySet<string> = new Set([
  "null",
  "boolean",
  "integer",
  "number",
  "string",
  "array",
  "object",
]);
const ANNOTATIONS: ReadonlySet<string> = new Set([
  "title",
  "description",
  "examples",
  "$schema",
  "$id",
]);
const SUPPORTED: ReadonlySet<string> = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "$ref",
  "$defs",
  "pattern",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "uniqueItems",
  "enum",
  "minimum",
  "maximum",
  "anyOf",
  "items",
]);
/** Palavra-chave → tipo de dado a que se aplica (strictTypes). */
const TYPED_KEYWORDS: Readonly<Record<string, JsonType>> = {
  pattern: "string",
  minLength: "string",
  maxLength: "string",
  minItems: "array",
  maxItems: "array",
  uniqueItems: "array",
  items: "array",
  minimum: "number",
  maximum: "number",
  properties: "object",
  required: "object",
  additionalProperties: "object",
};

interface Node {
  path: string;
  types: JsonType[] | null;
  properties: Map<string, Node> | null;
  required: string[] | null;
  additionalProperties: boolean | null;
  ref: string | null;
  pattern: { source: string; re: RegExp } | null;
  minLength: number | null;
  maxLength: number | null;
  minItems: number | null;
  maxItems: number | null;
  uniqueItems: boolean;
  enumValues: unknown[] | null;
  minimum: number | null;
  maximum: number | null;
  anyOf: Node[] | null;
  items: Node | null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function escapePointer(token: string): string {
  return token.replace(/~/g, "~0").replace(/\//g, "~1");
}

function nonNegativeInt(value: unknown, where: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new SchemaCompileError(`${where}: deve ser inteiro >= 0`);
  }
  return value;
}

function finiteNumber(value: unknown, where: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new SchemaCompileError(`${where}: deve ser número`);
  }
  return value;
}

function typeCovers(types: JsonType[] | null, wanted: JsonType): boolean {
  if (types === null) {
    return false;
  }
  if (wanted === "number") {
    return types.includes("number") || types.includes("integer");
  }
  return types.includes(wanted);
}

class Compiler {
  readonly defs = new Map<string, Node>();

  compile(schema: unknown, path: string): Node {
    if (!isPlainObject(schema)) {
      throw new SchemaCompileError(
        `${path || "#"}: schema deve ser um objeto (schemas booleanos não são usados no contrato)`,
      );
    }
    const where = path || "#";
    for (const key of Object.keys(schema)) {
      if (!SUPPORTED.has(key) && !ANNOTATIONS.has(key)) {
        throw new SchemaCompileError(`${where}: palavra-chave desconhecida "${key}" (modo strict)`);
      }
    }

    let types: JsonType[] | null = null;
    if ("type" in schema) {
      const t = schema.type;
      const list = Array.isArray(t) ? t : [t];
      if (list.length === 0 || !list.every((x) => typeof x === "string" && JSON_TYPES.has(x))) {
        throw new SchemaCompileError(`${where}/type: tipo inválido ${JSON.stringify(t)}`);
      }
      if (new Set(list).size !== list.length) {
        throw new SchemaCompileError(`${where}/type: tipos repetidos`);
      }
      types = list as JsonType[];
    }

    for (const [keyword, wanted] of Object.entries(TYPED_KEYWORDS)) {
      if (keyword in schema && !typeCovers(types, wanted)) {
        throw new SchemaCompileError(
          `${where}: "${keyword}" exige "type" com "${wanted}" no mesmo objeto (strictTypes)`,
        );
      }
    }

    const node: Node = {
      path: where,
      types,
      properties: null,
      required: null,
      additionalProperties: null,
      ref: null,
      pattern: null,
      minLength: null,
      maxLength: null,
      minItems: null,
      maxItems: null,
      uniqueItems: false,
      enumValues: null,
      minimum: null,
      maximum: null,
      anyOf: null,
      items: null,
    };

    if ("$defs" in schema) {
      const defs = schema.$defs;
      if (!isPlainObject(defs)) {
        throw new SchemaCompileError(`${where}/$defs: deve ser objeto`);
      }
      if (path !== "") {
        throw new SchemaCompileError(`${where}/$defs: só é suportado na raiz do schema`);
      }
      for (const [name, def] of Object.entries(defs)) {
        this.defs.set(name, this.compile(def, `#/$defs/${escapePointer(name)}`));
      }
    }
    if ("properties" in schema) {
      const props = schema.properties;
      if (!isPlainObject(props)) {
        throw new SchemaCompileError(`${where}/properties: deve ser objeto`);
      }
      node.properties = new Map();
      for (const [name, sub] of Object.entries(props)) {
        node.properties.set(name, this.compile(sub, `${where}/properties/${escapePointer(name)}`));
      }
    }
    if ("required" in schema) {
      const req = schema.required;
      if (
        !Array.isArray(req) ||
        !req.every((x) => typeof x === "string") ||
        new Set(req).size !== req.length
      ) {
        throw new SchemaCompileError(`${where}/required: deve ser lista de strings únicas`);
      }
      for (const name of req as string[]) {
        if (!node.properties?.has(name)) {
          throw new SchemaCompileError(
            `${where}/required: "${name}" não está em properties (strictRequired)`,
          );
        }
      }
      node.required = req as string[];
    }
    if ("additionalProperties" in schema) {
      if (typeof schema.additionalProperties !== "boolean") {
        throw new SchemaCompileError(
          `${where}/additionalProperties: só o valor booleano é suportado`,
        );
      }
      node.additionalProperties = schema.additionalProperties;
    }
    if ("$ref" in schema) {
      const ref = schema.$ref;
      if (typeof ref !== "string" || !/^#\/\$defs\/[^/]+$/.test(ref)) {
        throw new SchemaCompileError(`${where}/$ref: só "#/$defs/<nome>" é suportado`);
      }
      node.ref = decodeURIComponent(ref.slice("#/$defs/".length))
        .replace(/~1/g, "/")
        .replace(/~0/g, "~");
    }
    if ("pattern" in schema) {
      const p = schema.pattern;
      if (typeof p !== "string") {
        throw new SchemaCompileError(`${where}/pattern: deve ser string`);
      }
      try {
        node.pattern = { source: p, re: new RegExp(p, "u") };
      } catch (err) {
        throw new SchemaCompileError(
          `${where}/pattern: regex inválida (${(err as Error).message})`,
        );
      }
    }
    if ("minLength" in schema)
      node.minLength = nonNegativeInt(schema.minLength, `${where}/minLength`);
    if ("maxLength" in schema)
      node.maxLength = nonNegativeInt(schema.maxLength, `${where}/maxLength`);
    if ("minItems" in schema) node.minItems = nonNegativeInt(schema.minItems, `${where}/minItems`);
    if ("maxItems" in schema) node.maxItems = nonNegativeInt(schema.maxItems, `${where}/maxItems`);
    if ("uniqueItems" in schema) {
      if (typeof schema.uniqueItems !== "boolean") {
        throw new SchemaCompileError(`${where}/uniqueItems: deve ser booleano`);
      }
      node.uniqueItems = schema.uniqueItems;
    }
    if ("enum" in schema) {
      if (!Array.isArray(schema.enum) || schema.enum.length === 0) {
        throw new SchemaCompileError(`${where}/enum: deve ser lista não vazia`);
      }
      node.enumValues = schema.enum;
    }
    if ("minimum" in schema) node.minimum = finiteNumber(schema.minimum, `${where}/minimum`);
    if ("maximum" in schema) node.maximum = finiteNumber(schema.maximum, `${where}/maximum`);
    if ("anyOf" in schema) {
      const list = schema.anyOf;
      if (!Array.isArray(list) || list.length === 0) {
        throw new SchemaCompileError(`${where}/anyOf: deve ser lista não vazia`);
      }
      node.anyOf = list.map((sub, i) => this.compile(sub, `${where}/anyOf/${i}`));
    }
    if ("items" in schema) {
      if (Array.isArray(schema.items)) {
        throw new SchemaCompileError(
          `${where}/items: forma de tupla não existe em draft 2020 (use prefixItems)`,
        );
      }
      node.items = this.compile(schema.items, `${where}/items`);
    }
    return node;
  }

  checkRefs(root: Node): void {
    const visit = (n: Node): void => {
      if (n.ref !== null && !this.defs.has(n.ref)) {
        throw new SchemaCompileError(`${n.path}/$ref: definição "${n.ref}" inexistente`);
      }
      n.properties?.forEach(visit);
      n.anyOf?.forEach(visit);
      if (n.items) visit(n.items);
    };
    visit(root);
    this.defs.forEach(visit);
  }
}

function jsonTypeOf(v: unknown): JsonType {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  switch (typeof v) {
    case "boolean":
      return "boolean";
    case "number":
      return Number.isInteger(v) ? "integer" : "number";
    case "string":
      return "string";
    case "object":
      return "object";
    default:
      throw new TypeError(`valor não JSON: ${typeof v}`);
  }
}

function matchesType(t: JsonType, v: unknown): boolean {
  const actual = jsonTypeOf(v);
  if (t === "number") return actual === "number" || actual === "integer";
  return actual === t;
}

function codePointLength(s: string): number {
  return Array.from(s).length;
}

export interface CompiledSchema {
  validate(data: unknown): SchemaError[];
}

/** Compila o schema (erro de compilação = SchemaCompileError). */
export function compileSchema(schema: unknown): CompiledSchema {
  if (!isPlainObject(schema)) {
    throw new SchemaCompileError("#: schema deve ser um objeto");
  }
  const compiler = new Compiler();
  const root = compiler.compile(schema, "");
  compiler.checkRefs(root);
  const defs = compiler.defs;

  const run = (node: Node, data: unknown, instancePath: string, errors: SchemaError[]): void => {
    const err = (keyword: string, params: Record<string, unknown>, message: string): void => {
      errors.push({
        instancePath,
        schemaPath: `${node.path}/${keyword}`,
        keyword,
        params,
        message,
      });
    };

    if (node.ref !== null) {
      const target = defs.get(node.ref);
      if (target) run(target, data, instancePath, errors);
    }
    if (node.types !== null && !node.types.some((t) => matchesType(t, data))) {
      err("type", { type: node.types.join(",") }, `deve ser do tipo ${node.types.join(" | ")}`);
    }
    if (node.enumValues !== null) {
      const c = canonicalJson(data);
      if (!node.enumValues.some((e) => canonicalJson(e) === c)) {
        err(
          "enum",
          { allowedValues: node.enumValues },
          `deve ser um dos valores ${JSON.stringify(node.enumValues)}`,
        );
      }
    }
    if (node.anyOf !== null) {
      const branchErrors: SchemaError[] = [];
      let ok = false;
      for (const branch of node.anyOf) {
        const local: SchemaError[] = [];
        run(branch, data, instancePath, local);
        if (local.length === 0) {
          ok = true;
          break;
        }
        branchErrors.push(...local);
      }
      if (!ok) {
        errors.push(...branchErrors);
        err("anyOf", {}, "não casa com nenhuma alternativa de anyOf");
      }
    }

    if (typeof data === "string") {
      if (node.minLength !== null || node.maxLength !== null) {
        const len = codePointLength(data);
        if (node.minLength !== null && len < node.minLength) {
          err(
            "minLength",
            { limit: node.minLength },
            `deve ter no mínimo ${node.minLength} caracteres`,
          );
        }
        if (node.maxLength !== null && len > node.maxLength) {
          err(
            "maxLength",
            { limit: node.maxLength },
            `deve ter no máximo ${node.maxLength} caracteres`,
          );
        }
      }
      if (node.pattern !== null && !node.pattern.re.test(data)) {
        err(
          "pattern",
          { pattern: node.pattern.source },
          `deve casar com o padrão "${node.pattern.source}"`,
        );
      }
    }
    if (typeof data === "number") {
      if (node.minimum !== null && data < node.minimum) {
        err("minimum", { comparison: ">=", limit: node.minimum }, `deve ser >= ${node.minimum}`);
      }
      if (node.maximum !== null && data > node.maximum) {
        err("maximum", { comparison: "<=", limit: node.maximum }, `deve ser <= ${node.maximum}`);
      }
    }
    if (Array.isArray(data)) {
      if (node.minItems !== null && data.length < node.minItems) {
        err("minItems", { limit: node.minItems }, `deve ter no mínimo ${node.minItems} itens`);
      }
      if (node.maxItems !== null && data.length > node.maxItems) {
        err("maxItems", { limit: node.maxItems }, `deve ter no máximo ${node.maxItems} itens`);
      }
      if (node.uniqueItems) {
        const seen = new Map<string, number>();
        for (let i = 0; i < data.length; i++) {
          const c = canonicalJson(data[i]);
          const j = seen.get(c);
          if (j !== undefined) {
            err(
              "uniqueItems",
              { i, j },
              `não pode ter itens repetidos (itens ${j} e ${i} são iguais)`,
            );
            break;
          }
          seen.set(c, i);
        }
      }
      if (node.items !== null) {
        for (let i = 0; i < data.length; i++) {
          run(node.items, data[i], `${instancePath}/${i}`, errors);
        }
      }
    }
    if (isPlainObject(data)) {
      if (node.required !== null) {
        for (const name of node.required) {
          if (!Object.prototype.hasOwnProperty.call(data, name)) {
            err("required", { missingProperty: name }, `campo obrigatório ausente: "${name}"`);
          }
        }
      }
      if (node.properties !== null) {
        for (const [name, sub] of node.properties) {
          if (Object.prototype.hasOwnProperty.call(data, name)) {
            run(sub, data[name], `${instancePath}/${escapePointer(name)}`, errors);
          }
        }
      }
      if (node.additionalProperties === false) {
        for (const name of Object.keys(data)) {
          if (!node.properties?.has(name)) {
            err(
              "additionalProperties",
              { additionalProperty: name },
              `campo não permitido: "${name}"`,
            );
          }
        }
      }
    }
  };

  return {
    validate(data: unknown): SchemaError[] {
      const errors: SchemaError[] = [];
      run(root, data, "", errors);
      return errors;
    },
  };
}

/** JSON Pointer do dado para o achado: em required/additionalProperties aponta para o campo, não para o objeto. */
export function findingPointer(e: SchemaError): string {
  const prop = e.params.missingProperty ?? e.params.additionalProperty;
  return typeof prop === "string" ? `${e.instancePath}/${escapePointer(prop)}` : e.instancePath;
}
