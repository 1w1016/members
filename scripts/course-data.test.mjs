import assert from "node:assert/strict";
import test from "node:test";
import { countSubmissionCharacters, isValidStudentId } from "./course-data.mjs";

test("500 字限制按可见字符统计，不计空白和 Markdown 标记", () => {
  const markdown = `## 关键发现

这是 **重要** 内容。

- 第一项
- 第二项

[来源](https://example.com)`;

  assert.equal(countSubmissionCharacters(markdown), 19);
});

test("学号必须是 2026 开头的 13 位数字", () => {
  assert.equal(isValidStudentId("2026000000000"), true);
  assert.equal(isValidStudentId("202600000000"), false);
  assert.equal(isValidStudentId("20260000000000"), false);
  assert.equal(isValidStudentId("2025000000000"), false);
  assert.equal(isValidStudentId("2026ABCDEFGHI"), false);
});
