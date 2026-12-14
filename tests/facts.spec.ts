import { describe, expect, it } from "vitest";

import {
  configParagraphs,
  configSegments,
  dataSegments,
  paramDocs,
  tableNames,
  usageSegments,
  type FactSegment,
} from "../docs/.vitepress/theme/components/content/facts";

function plain(segments: FactSegment[]): string {
  return segments.map((segment) => ("code" in segment ? segment.code : segment.text)).join("");
}

describe("configSegments", () => {
  it("缺少表名时说明没有配置项", () => {
    expect(plain(configSegments({}))).toBe("模块没有配置项。");
  });

  it("声明公开表时给出全局默认层与用户覆盖层路径", () => {
    expect(plain(configSegments({ table: "module_coin" }))).toBe(
      "配置表为 module_coin。只读默认值位于 config/global/module_coin.global.toml，用户覆盖项保存在 config/module_coin.toml 中。",
    );
  });

  it("同时声明公开表与密钥表时合并输出", () => {
    expect(plain(configSegments({ table: "bot_discord", secret: true }))).toBe(
      "配置表为 bot_discord，密钥表为 bot_discord_secret。只读默认值位于 config/global/bot_discord.global.toml，用户覆盖项与密钥保存在 config/bot_discord.toml 中。",
    );
  });

  it("仅声明敏感配置表时按基础名推断文件", () => {
    expect(plain(configSegments({ table: "module_github_secret", file: "config/module_github.toml" }))).toBe(
      "密钥表为 module_github_secret。只读默认值位于 config/global/module_github.global.toml，密钥保存在 config/module_github.toml 中。",
    );
  });

  it("关闭默认层路径并覆盖用户配置文件", () => {
    expect(
      plain(
        configSegments({
          table: "bot_telegram",
          file: "config/bot_telegram-alt.toml",
          globalFile: false,
        }),
      ),
    ).toBe("配置表为 bot_telegram，配置文件位于 config/bot_telegram-alt.toml。");
  });

  it("传入适配器平台名时追加多实例配置段落", () => {
    const paragraphs = configParagraphs({
      table: "bot_discord",
      secret: true,
      instance: "discord",
    }).map(plain);
    expect(paragraphs).toEqual([
      "配置表为 bot_discord，密钥表为 bot_discord_secret。只读默认值位于 config/global/bot_discord.global.toml，用户覆盖项与密钥保存在 config/bot_discord.toml 中。",
      "需要运行多个实例时，可执行 akaribot adapter instance add discord <实例 ID> 新增实例。对应配置文件为 config/bot_discord-<实例 ID>.toml，配置表与密钥表分别为 bot_discord-<实例 ID> 与 bot_discord-<实例 ID>_secret。",
    ]);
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
