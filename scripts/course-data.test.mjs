import assert from "node:assert/strict";
import test from "node:test";
import { countSubmissionCharacters } from "./course-data.mjs";

test("500 字限制按可见字符统计，不计空白和 Markdown 标记", () => {
  const markdown = `## 关键发现

这是 **重要** 内容。

- 第一项
- 第二项

[来源](https://example.com)`;

  assert.equal(countSubmissionCharacters(markdown), 19);
});
