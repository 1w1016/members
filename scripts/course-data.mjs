import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ASSIGNMENT_DIR = path.join(ROOT, "assignments");
export const SUBMISSION_DIR = path.join(ROOT, "submissions");

const ASSIGNMENT_STATUSES = new Set(["open", "closed", "draft"]);
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GITHUB_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const STUDENT_ID_PATTERN = /^\d{8,20}$/;
export const MAX_SUBMISSION_BYTES = 200 * 1024;

export async function listMarkdownFiles(directory) {
  let entries;

  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && !entry.name.startsWith("_"))
    .map((entry) => path.join(directory, entry.name))
    .sort();
}

export async function listSubmissionFiles() {
  let authorDirectories;

  try {
    authorDirectories = await readdir(SUBMISSION_DIR, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const files = [];
  for (const entry of authorDirectories) {
    if (!entry.isDirectory() || entry.name.startsWith("_")) {
      continue;
    }

    const directory = path.join(SUBMISSION_DIR, entry.name);
    const directoryFiles = await readdir(directory, { withFileTypes: true });
    files.push(
      ...directoryFiles
        .filter((file) => file.isFile() && file.name.endsWith(".md") && !file.name.startsWith("_"))
        .map((file) => path.join(directory, file.name)),
    );
  }

  return files.sort();
}

export function relativePath(absolutePath) {
  return path.relative(ROOT, absolutePath).split(path.sep).join("/");
}

export async function readMarkdown(absolutePath) {
  const source = await readFile(absolutePath, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/u.exec(source);

  if (!match) {
    throw new Error(`${relativePath(absolutePath)} 缺少 YAML front matter（文件必须以 --- 开始）`);
  }

  let data;
  try {
    data = parseYaml(match[1]) ?? {};
  } catch (error) {
    throw new Error(`${relativePath(absolutePath)} 的 front matter YAML 格式错误：${error.message}`);
  }

  if (typeof data !== "object" || Array.isArray(data)) {
    throw new Error(`${relativePath(absolutePath)} 的 front matter 必须是键值对`);
  }

  return {
    data,
    body: match[2].trim(),
    bytes: Buffer.byteLength(source, "utf8"),
  };
}

export async function loadAssignments() {
  const files = await listMarkdownFiles(ASSIGNMENT_DIR);
  const assignments = [];
  const ids = new Set();

  for (const file of files) {
    const markdown = await readMarkdown(file);
    const data = markdown.data;
    const filename = path.basename(file, ".md");
    const errors = [];

    if (typeof data.id !== "string" || !SLUG_PATTERN.test(data.id)) {
      errors.push("id 必须是只含小写字母、数字和连字符的 slug");
    }
    if (data.id !== filename) {
      errors.push(`id（${String(data.id)}）必须与文件名（${filename}.md）一致`);
    }
    if (ids.has(data.id)) {
      errors.push(`id "${data.id}" 重复`);
    }
    if (typeof data.title !== "string" || !data.title.trim()) {
      errors.push("title 不能为空");
    }
    if (typeof data.description !== "string" || !data.description.trim()) {
      errors.push("description 不能为空");
    }
    if (!ASSIGNMENT_STATUSES.has(data.status)) {
      errors.push("status 必须是 open、closed 或 draft");
    }
    if (!Number.isInteger(data.order) || data.order < 0) {
      errors.push("order 必须是非负整数");
    }
    if (!isValidDate(data.due)) {
      errors.push("due 必须是包含时区的 ISO 8601 时间，例如 2026-12-15T23:59:59+08:00");
    }
    if (
      data.maxCharacters !== undefined
      && (!Number.isInteger(data.maxCharacters) || data.maxCharacters < 1)
    ) {
      errors.push("maxCharacters 必须是正整数");
    }
    if (markdown.body.length < 20) {
      errors.push("作业说明正文不能少于 20 个字符");
    }
    if (errors.length) {
      throw new Error(`${relativePath(file)}：\n- ${errors.join("\n- ")}`);
    }

    ids.add(data.id);
    assignments.push({
      ...data,
      file,
      instructionsMarkdown: markdown.body,
    });
  }

  return assignments.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "zh-CN"));
}

export async function loadSubmissions(assignments) {
  const files = await listSubmissionFiles();
  const assignmentMap = new Map(assignments.map((assignment) => [assignment.id, assignment]));
  const submissions = [];
  const seen = new Set();
  const githubStudentIds = new Map();
  const studentIdGithubs = new Map();

  for (const file of files) {
    const markdown = await readMarkdown(file);
    const data = markdown.data;
    const relative = relativePath(file);
    const parts = relative.split("/");
    const errors = [];

    if (markdown.bytes > MAX_SUBMISSION_BYTES) {
      errors.push(`文件不能超过 ${MAX_SUBMISSION_BYTES / 1024} KB`);
    }
    if (parts.length !== 3) {
      errors.push("提交文件必须位于 submissions/<github-username>/<assignment-id>.md");
    }

    const pathGithub = parts[1] ?? "";
    const pathAssignment = path.basename(file, ".md");

    if (!GITHUB_PATTERN.test(pathGithub)) {
      errors.push("提交目录名必须是有效的 GitHub 用户名");
    }
    if (typeof data.github !== "string" || !GITHUB_PATTERN.test(data.github)) {
      errors.push("github 必须是有效的 GitHub 用户名");
    } else if (data.github.toLowerCase() !== pathGithub.toLowerCase()) {
      errors.push(`github（${data.github}）必须与目录名（${pathGithub}）一致`);
    }
    if (typeof data.assignment !== "string" || !assignmentMap.has(data.assignment)) {
      errors.push(`assignment（${String(data.assignment)}）不是已发布作业`);
    } else if (data.assignment !== pathAssignment) {
      errors.push(`assignment（${data.assignment}）必须与文件名（${pathAssignment}.md）一致`);
    }
    if (typeof data.studentName !== "string" || !data.studentName.trim()) {
      errors.push("studentName 不能为空");
    }
    if (typeof data.studentId !== "string" || !STUDENT_ID_PATTERN.test(data.studentId)) {
      errors.push("studentId 必须是 8 至 20 位数字");
    }
    if (typeof data.title !== "string" || !data.title.trim()) {
      errors.push("title 不能为空");
    }
    if (!isValidDate(data.submittedAt)) {
      errors.push("submittedAt 必须是包含时区的 ISO 8601 时间");
    }
    if (markdown.body.length < 20) {
      errors.push("作业正文不能少于 20 个字符");
    }

    const assignment = assignmentMap.get(data.assignment);
    const characterCount = countSubmissionCharacters(markdown.body);
    if (assignment?.maxCharacters && characterCount > assignment.maxCharacters) {
      errors.push(
        `作业正文不能超过 ${assignment.maxCharacters} 字（当前 ${characterCount} 字，不含空白）`,
      );
    }

    if (typeof data.studentId === "string" && STUDENT_ID_PATTERN.test(data.studentId)) {
      const normalizedGithub = String(data.github).toLowerCase();
      const existingGithub = studentIdGithubs.get(data.studentId);
      const existingStudentId = githubStudentIds.get(normalizedGithub);

      if (existingGithub && existingGithub !== normalizedGithub) {
        errors.push(
          `学号 ${data.studentId} 已绑定 GitHub 账号 @${existingGithub}，不能绑定另一个账号`,
        );
      }
      if (existingStudentId && existingStudentId !== data.studentId) {
        errors.push(
          `GitHub 账号 @${normalizedGithub} 已使用学号 ${existingStudentId}，学号不能中途改变`,
        );
      }
    }

    const key = `${String(data.github).toLowerCase()}/${String(data.assignment)}`;
    if (seen.has(key)) {
      errors.push(`同一学生重复提交了作业 ${String(data.assignment)}`);
    }

    if (errors.length) {
      throw new Error(`${relative}：\n- ${errors.join("\n- ")}`);
    }

    seen.add(key);
    if (typeof data.studentId === "string" && STUDENT_ID_PATTERN.test(data.studentId)) {
      githubStudentIds.set(String(data.github).toLowerCase(), data.studentId);
      studentIdGithubs.set(data.studentId, String(data.github).toLowerCase());
    }
    submissions.push({
      assignment: data.assignment,
      github: data.github,
      studentId: data.studentId,
      studentName: data.studentName.trim(),
      title: data.title.trim(),
      submittedAt: new Date(data.submittedAt).toISOString(),
      path: relative,
      bodyMarkdown: markdown.body,
    });
  }

  return submissions.sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  );
}

export function isValidDate(value) {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return false;
  }
  return !Number.isNaN(new Date(value).getTime());
}

export function countSubmissionCharacters(value) {
  const visibleText = String(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/gu, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")
    .replace(/<[^>]+>/gu, "")
    .replace(/^[ \t]{0,3}(?:#{1,6}|[-+*]|\d+\.)[ \t]+/gmu, "")
    .replace(/[>*_~`|]/gu, "")
    .replace(/-{3,}/gu, "")
    .replace(/\s/gu, "");
  return Array.from(visibleText).length;
}

export function isMaintainerAssociation(association) {
  return ["OWNER", "MEMBER", "COLLABORATOR", "MAINTAINER"].includes(
    String(association).toUpperCase(),
  );
}
