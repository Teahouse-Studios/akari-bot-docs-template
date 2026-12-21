/**
 * 模块事实句的文本构造。
 *
 * 模块页在「配置」「数据表」「命令」三处重复同一批句子，句式固定、只有表名与模块名变化。
 * 组件只负责呈现，句子在这里拼装，便于单测与后续新增事实类型。
 */

/** 片段为纯文本或代码片段，代码片段渲染为 `<code>`。 */
export type FactSegment = { text: string } | { code: string };

function text(value: string): FactSegment {
  return { text: value };
}

function code(value: string): FactSegment {
  return { code: value };
}

export const DEFAULT_FACT_LABELS: Readonly<Record<string, string>> = {
  gen_config_location: "文件位置",
  gen_config_public: "默认值保存在 `{global_file}`。\n修改配置请编辑 `{file}` 中的 `[{table}]` 配置表。",
  gen_config_public_no_global: "修改配置请编辑 `{file}` 中的 `[{table}]` 配置表。",
  gen_config_secret: "填写密钥请编辑 `{file}` 中的 `[{secret}]` 配置表。",
  gen_config_instance:
    "需要多个实例时，执行 `akaribot adapter instance add {instance} <实例 ID>`，会生成独立配置文件 `config/{base}-<实例 ID>.toml`。",
  gen_data_none: "模块不保存数据。",
  gen_data_count: "模块共有 {count} 张数据表，表结构位于 `{model}`。",
  gen_data_list: "模块的数据表为 `{declaration}`，表结构位于 `{model}`。",
  gen_alias_label: "别名：",
};

export type FactLabelResolver = (
  key: string,
  params?: Readonly<Record<string, string | number>>,
) => string;

function defaultLabelResolver(
  key: string,
  params: Readonly<Record<string, string | number>> = {},
): string {
  const template = DEFAULT_FACT_LABELS[key] ?? "";
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** 将已替换占位符的文案按反引号拆分为纯文本与代码片段。 */
export function templateSegments(rendered: string): FactSegment[] {
  if (!rendered) {
    return [];
  }
  const segments: FactSegment[] = [];
  const pattern = /`([^`]+)`/g;
  let cursor = 0;
  for (const match of rendered.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      segments.push(text(rendered.slice(cursor, start)));
    }
    segments.push(code(match[1]));
    cursor = start + match[0].length;
  }
  if (cursor < rendered.length) {
    segments.push(text(rendered.slice(cursor)));
  }
  return segments;
}

export interface ConfigLocationOptions {
  /** 配置表名。 */
  table: string;
  /** 用户覆盖层配置文件路径，默认为 `config/<基础名>.toml`。 */
  file?: string;
  /** 只读默认层配置文件路径，默认为 `config/global/<基础名>.global.toml`，传入 `false` 时省略。 */
  globalFile?: string | false;
}

function stripSecretSuffix(name: string): string {
  if (name === "secret") {
    return "config";
  }
  return name.endsWith("_secret") ? name.slice(0, -"_secret".length) : name;
}

export function isSecretTableName(table: string): boolean {
  const name = table.trim();
  return name === "secret" || name.endsWith("_secret");
}

export function configLocationText(
  props: ConfigLocationOptions,
  resolveLabel: FactLabelResolver = defaultLabelResolver,
): string {
  const rawTable = props.table.trim();
  if (!rawTable) {
    return "";
  }
  const isSecret = isSecretTableName(rawTable);
  const base = stripSecretSuffix(rawTable);
  const file = (props.file ?? "").trim() || `config/${base}.toml`;
  if (isSecret) {
    return resolveLabel("gen_config_secret", {
      table: rawTable,
      secret: rawTable,
      file,
    });
  }
  const globalFile =
    props.globalFile === false
      ? ""
      : (typeof props.globalFile === "string" ? props.globalFile.trim() : "") ||
        `config/global/${base}.global.toml`;
  const key = globalFile ? "gen_config_public" : "gen_config_public_no_global";
  return resolveLabel(key, {
    table: rawTable,
    secret: rawTable,
    file,
    global_file: globalFile,
  });
}

export function configInstanceText(
  props: { table?: string; instance?: string },
  resolveLabel: FactLabelResolver = defaultLabelResolver,
): string {
  const instance = (props.instance ?? "").trim();
  if (!instance) {
    return "";
  }
  const rawTable = (props.table ?? "").trim();
  const base = rawTable ? stripSecretSuffix(rawTable) : `bot_${instance}`;
  return resolveLabel("gen_config_instance", { instance, base });
}

export interface DataFacts {
  /** 模块拥有的数据表，数组或以逗号分隔的表名。 */
  tables?: string | string[];
  /** 表结构所在文件，默认为 `database/models.py`。 */
  model?: string;
  /** 是否在句中列出表名，页面随后用表格罗列表结构时可设为 `false`。 */
  list?: boolean;
}

export function tableNames(tables?: string | string[]): string[] {
  if (!tables) {
    return [];
  }
  const items = Array.isArray(tables) ? tables : tables.split(",");
  return items.map((item) => item.trim()).filter(Boolean);
}

export function dataSegments(
  props: DataFacts,
  resolveLabel: FactLabelResolver = defaultLabelResolver,
): FactSegment[] {
  const tables = tableNames(props.tables);
  if (!tables.length) {
    return templateSegments(resolveLabel("gen_data_none"));
  }
  const model = (props.model ?? "").trim() || "database/models.py";
  if (props.list === false) {
    return templateSegments(
      resolveLabel("gen_data_count", { count: tables.length, model }),
    );
  }
  const declaration = `owned_tables = [${tables.map((table) => `"${table}"`).join(", ")}]`;
  return templateSegments(
    resolveLabel("gen_data_list", { declaration, model }),
  );
}

export interface AliasFacts {
  /** 模块级别名，数组或以逗号分隔的别名。 */
  names?: string | string[];
}

/** 模块级别名（`module(..., alias=...)`），对模块下所有命令生效。 */
export function aliasNames(names?: string | string[]): string[] {
  return tableNames(names);
}

/** 用法片段：普通文本、参数占位符或选项标志。 */
export type UsageSegment =
  | { kind: "text"; text: string }
  | { kind: "param"; text: string; name: string; required: boolean }
  | { kind: "option"; text: string; name: string; required: boolean };

const OPTION_FLAG_AT_START = /^-{1,2}[A-Za-z][A-Za-z0-9-]*(?=$|[\s\])|/,=])/;
const OPTION_FLAG_BOUNDARY = /[\s\[(|/,]/;

/** 提取选项声明中的标志名（例如 `"-m <module>"` -> `["-m"]`、`"-l, --lang"` -> `["-l", "--lang"]`）。 */
export function optionFlagTokens(flag: string): string[] {
  const tokens: string[] = [];
  for (let index = 0; index < flag.length; index += 1) {
    if (flag[index] !== "-") {
      continue;
    }
    if (index > 0 && !OPTION_FLAG_BOUNDARY.test(flag[index - 1])) {
      continue;
    }
    const match = OPTION_FLAG_AT_START.exec(flag.slice(index));
    if (!match) {
      continue;
    }
    if (!tokens.includes(match[0])) {
      tokens.push(match[0]);
    }
    index += match[0].length - 1;
  }
  return tokens;
}

/**
 * 解析用法行：`<name>` 为必填参数，`[<name>]` 为可选参数，方括号可嵌套；
 * 位于边界后的 `-x` / `--flag` 标志识别为选项片段，方括号本身留在文本片段里。
 */
export function usageSegments(usage: string): UsageSegment[] {
  const segments: UsageSegment[] = [];
  let depth = 0;
  let buffer = "";
  const flush = () => {
    if (buffer) {
      segments.push({ kind: "text", text: buffer });
      buffer = "";
    }
  };
  for (let index = 0; index < usage.length; index += 1) {
    const char = usage[index];
    if (char === "[") {
      depth += 1;
      buffer += char;
      continue;
    }
    if (char === "]") {
      depth = Math.max(0, depth - 1);
      buffer += char;
      continue;
    }
    if (char === "<") {
      const end = usage.indexOf(">", index + 1);
      const name = end > index + 1 ? usage.slice(index + 1, end).trim() : "";
      if (name && !/\s/.test(name)) {
        flush();
        segments.push({ kind: "param", text: usage.slice(index, end + 1), name, required: depth === 0 });
        index = end;
        continue;
      }
    }
    if (char === "-" && (index === 0 || OPTION_FLAG_BOUNDARY.test(usage[index - 1]))) {
      const match = OPTION_FLAG_AT_START.exec(usage.slice(index));
      if (match) {
        flush();
        segments.push({ kind: "option", text: match[0], name: match[0], required: depth === 0 });
        index += match[0].length - 1;
        continue;
      }
    }
    buffer += char;
  }
  flush();
  return segments;
}

/** 参数说明：`["name=说明"]` 或 `{ name: "说明" }`。 */
export type ParamSpec = Record<string, string> | string[];

export interface ParamDoc {
  name: string;
  /** 用法里的写法，必填为 `<name>`，可选为 `[name]`。 */
  symbol: string;
  description: string;
  required: boolean;
}

function paramSpec(specs?: ParamSpec): Record<string, string> {
  if (!specs) {
    return {};
  }
  if (!Array.isArray(specs)) {
    return { ...specs };
  }
  const map: Record<string, string> = {};
  for (const entry of specs) {
    const separator = entry.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const name = entry.slice(0, separator).trim();
    const description = entry.slice(separator + 1).trim();
    if (name && description) {
      map[name] = description;
    }
  }
  return map;
}

/**
 * 按用法行的出现顺序汇总参数；同一参数出现在多条用法里时，
 * 只要有一处必填就记为必填（该命令在某些用法下无法省略）。
 */
export function paramDocs(usages: string[], specs?: ParamSpec): ParamDoc[] {
  const descriptions = paramSpec(specs);
  const order: string[] = [];
  const required = new Map<string, boolean>();
  for (const usage of usages) {
    for (const segment of usageSegments(usage)) {
      if (segment.kind !== "param") {
        continue;
      }
      if (!required.has(segment.name)) {
        order.push(segment.name);
        required.set(segment.name, false);
      }
      required.set(segment.name, required.get(segment.name) || segment.required);
    }
  }
  return order.map((name) => {
    const isRequired = required.get(name) === true;
    return {
      name,
      symbol: isRequired ? `<${name}>` : `[${name}]`,
      description: descriptions[name] ?? "",
      required: isRequired,
    };
  });
}
