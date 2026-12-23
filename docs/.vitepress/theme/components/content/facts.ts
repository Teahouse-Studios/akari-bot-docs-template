/**
 * Bot-specific fact sentence builders.
 *
 * Pure parsing helpers (`aliasNames`, `optionFlagTokens`, `paramDocs`,
 * `templateSegments`, `usageSegments`) are re-exported from
 * `akari-ui-components/reference` to avoid duplicating parser logic.
 */

import {
  templateSegments,
  type FactSegment,
} from "akari-ui-components/reference";

export {
  aliasNames,
  optionFlagTokens,
  paramDocs,
  templateSegments,
  usageSegments,
  type FactSegment,
  type ParamDoc,
  type ParamSpec,
  type UsageSegment,
} from "akari-ui-components/reference";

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

export interface ConfigLocationSpec {
  /** 配置表名。 */
  table: string;
  /** 用户覆盖层配置文件路径，默认为 `config/<基础名>.toml`。 */
  file?: string;
  /** 只读默认层配置文件路径，默认为 `config/global/<基础名>.global.toml`，传入 `false` 时省略。 */
  globalFile?: string | false;
}

export type ConfigLocationOptions = ConfigLocationSpec;

export interface ConfigInstanceSpec {
  table?: string;
  instance?: string;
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
  props: ConfigLocationSpec,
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
  props: ConfigInstanceSpec,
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
