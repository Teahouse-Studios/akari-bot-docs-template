import { describe, expect, it } from "vitest";

import {
  configInstanceText,
  configLocationText,
  dataSegments,
  isSecretTableName,
  optionFlagTokens,
  paramDocs,
  tableNames,
  usageSegments,
  type FactSegment,
} from "../docs/.vitepress/theme/components/content/facts";

function plain(segments: FactSegment[]): string {
  return segments.map((segment) => ("code" in segment ? segment.code : segment.text)).join("");
}

describe("configLocationText", () => {
  it("空白表名返回空字符串", () => {
    expect(configLocationText({ table: "   " })).toBe("");
  });

  it("声明公开表时给出全局默认层与用户覆盖层路径", () => {
    expect(configLocationText({ table: "module_coin" })).toBe(
      "默认值保存在 `config/global/module_coin.global.toml`。\n修改配置请编辑 `config/module_coin.toml` 中的 `[module_coin]` 配置表。",
    );
  });

  it("声明密钥表时按基础名推断文件", () => {
    expect(isSecretTableName("module_github_secret")).toBe(true);
    expect(isSecretTableName("secret")).toBe(true);
    expect(isSecretTableName("module_coin")).toBe(false);
    expect(configLocationText({ table: "module_github_secret" })).toBe(
      "填写密钥请编辑 `config/module_github.toml` 中的 `[module_github_secret]` 配置表。",
    );
    expect(configLocationText({ table: "secret" })).toBe(
      "填写密钥请编辑 `config/config.toml` 中的 `[secret]` 配置表。",
    );
  });

  it("关闭默认层路径并覆盖用户配置文件", () => {
    expect(
      configLocationText({
        table: "bot_telegram",
        file: "config/bot_telegram-alt.toml",
        globalFile: false,
      }),
    ).toBe("修改配置请编辑 `config/bot_telegram-alt.toml` 中的 `[bot_telegram]` 配置表。");
  });

  it("允许自定义默认层与用户层路径", () => {
    expect(
      configLocationText({
        table: "bot_discord",
        file: "config/custom.toml",
        globalFile: "config/global/custom.global.toml",
      }),
    ).toBe("默认值保存在 `config/global/custom.global.toml`。\n修改配置请编辑 `config/custom.toml` 中的 `[bot_discord]` 配置表。");
  });
});

describe("configInstanceText", () => {
  it("未指定实例平台时返回空字符串", () => {
    expect(configInstanceText({ table: "bot_discord" })).toBe("");
  });

  it("传入平台名时生成多实例说明", () => {
    expect(configInstanceText({ table: "bot_discord", instance: "discord" })).toBe(
      "需要多个实例时，执行 `akaribot adapter instance add discord <实例 ID>`，会生成独立配置文件 `config/bot_discord-<实例 ID>.toml`。",
    );
    expect(configInstanceText({ instance: "telegram" })).toBe(
      "需要多个实例时，执行 `akaribot adapter instance add telegram <实例 ID>`，会生成独立配置文件 `config/bot_telegram-<实例 ID>.toml`。",
    );
  });
});

describe("dataSegments", () => {
  it("缺少表名时说明不保存数据", () => {
    expect(plain(dataSegments({}))).toBe("模块不保存数据。");
  });

  it("列出表名并给出表结构位置", () => {
    expect(plain(dataSegments({ tables: "module_phigros_bind_info" }))).toBe(
      '模块的数据表为 owned_tables = ["module_phigros_bind_info"]，表结构位于 database/models.py。',
    );
  });

  it("接受表名数组并保持顺序", () => {
    expect(plain(dataSegments({ tables: ["module_a", "module_b"] }))).toBe(
      '模块的数据表为 owned_tables = ["module_a", "module_b"]，表结构位于 database/models.py。',
    );
  });

  it("关闭列表时只报数量", () => {
    expect(plain(dataSegments({ tables: "module_a,module_b", list: false }))).toBe(
      "模块共有 2 张数据表，表结构位于 database/models.py。",
    );
  });
});

describe("tableNames", () => {
  it("忽略空白项", () => {
    expect(tableNames(" module_a , ,module_b ")).toEqual(["module_a", "module_b"]);
    expect(tableNames(undefined)).toEqual([]);
  });
});

describe("usageSegments", () => {
  it("把必填参数与前后文本分开", () => {
    expect(usageSegments("wiki <pagename>")).toEqual([
      { kind: "text", text: "wiki " },
      { kind: "param", text: "<pagename>", name: "pagename", required: true },
    ]);
  });

  it("方括号内的参数为可选，括号本身留在文本里", () => {
    expect(usageSegments("查询 [<city>]")).toEqual([
      { kind: "text", text: "查询 [" },
      { kind: "param", text: "<city>", name: "city", required: false },
      { kind: "text", text: "]" },
    ]);
  });

  it("嵌套方括号内的参数仍为可选", () => {
    const params = usageSegments("[<a> [<b>]]").filter((segment) => segment.kind === "param");
    expect(params.map((segment) => segment.required)).toEqual([false, false]);
  });

  it("识别短选项与长选项标志，不拆分连字符命令名", () => {
    expect(usageSegments("wiki <pagename> [-l <lang>]")).toEqual([
      { kind: "text", text: "wiki " },
      { kind: "param", text: "<pagename>", name: "pagename", required: true },
      { kind: "text", text: " [" },
      { kind: "option", text: "-l", name: "-l", required: false },
      { kind: "text", text: " " },
      { kind: "param", text: "<lang>", name: "lang", required: false },
      { kind: "text", text: "]" },
    ]);
    expect(usageSegments("maimai update [--no-cover]")).toEqual([
      { kind: "text", text: "maimai update [" },
      { kind: "option", text: "--no-cover", name: "--no-cover", required: false },
      { kind: "text", text: "]" },
    ]);
    expect(usageSegments("chemical-code")).toEqual([
      { kind: "text", text: "chemical-code" },
    ]);
  });
});

describe("optionFlagTokens", () => {
  it("提取短选项、带占位符选项与多别名选项标志", () => {
    expect(optionFlagTokens("-l")).toEqual(["-l"]);
    expect(optionFlagTokens("-m <module>")).toEqual(["-m"]);
    expect(optionFlagTokens("-l, --lang <lang>")).toEqual(["-l", "--lang"]);
  });
});

describe("paramDocs", () => {
  it("按出现顺序汇总并补上说明", () => {
    expect(paramDocs(["wiki <pagename> [<section>]"], ["section=章节名", "pagename=页面名称"])).toEqual([
      { name: "pagename", symbol: "<pagename>", description: "页面名称", required: true },
      { name: "section", symbol: "[section]", description: "章节名", required: false },
    ]);
  });

  it("同一参数在任一用法中必填即记为必填", () => {
    const [doc] = paramDocs(["list [<count>]", "list <count>"]);
    expect(doc.required).toBe(true);
    expect(doc.symbol).toBe("<count>");
  });

  it("接受对象形式的说明并忽略空说明", () => {
    expect(paramDocs(["<a> <b>"], { a: "甲" })).toEqual([
      { name: "a", symbol: "<a>", description: "甲", required: true },
      { name: "b", symbol: "<b>", description: "", required: true },
    ]);
  });
});
