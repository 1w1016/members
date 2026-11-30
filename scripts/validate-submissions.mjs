import { execFileSync } from "node:child_process";
import { lstat } from "node:fs/promises";
import path from "node:path";
import {
  MAX_SUBMISSION_BYTES,
  ROOT,
  isMaintainerAssociation,
  listSubmissionFiles,
  loadAssignments,
  loadSubmissions,
  relativePath,
} from "./course-data.mjs";

function fail(message) {
  console.error(`\n提交校验失败：\n${message}\n`);
  process.exit(1);
}

function git(args) {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function getChangedFiles(baseSha, headSha) {
  if (!baseSha || !headSha) {
    return [];
  }

  const output = git([
    "diff",
    "--name-status",
    "--find-renames",
    "--diff-filter=AMDRC",
    `${baseSha}...${headSha}`,
  ]);

  return output
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line) => {
      const [status, firstPath, secondPath] = line.split("\t");
      return {
        status,
        path: secondPath || firstPath,
        oldPath: secondPath ? firstPath : undefined,
      };
    });
}

function validatePullRequestScope({ changedFiles, author, association }) {
  if (!author || !changedFiles.length || isMaintainerAssociation(association)) {
    return;
  }

  const expectedDirectory = `submissions/${author.toLowerCase()}/`;
  const invalidFiles = changedFiles.filter((file) =>
    [file.path, file.oldPath]
      .filter(Boolean)
      .some((changedPath) => !changedPath.toLowerCase().startsWith(expectedDirectory)),
  );

  if (invalidFiles.length) {
    fail(
      [
        `PR 作者 @${author} 的提交只能修改自己的目录：`,
        `  ${expectedDirectory}<assignment-id>.md`,
        "",
        "不允许修改的文件：",
        ...invalidFiles.map((file) => `  - ${file.path}`),
        "",
        "如果这份 PR 需要修改作业说明或网站，请联系课程维护者。",
      ].join("\n"),
    );
  }

  if (changedFiles.length !== 1) {
    fail(
      [
        `每份 PR 请只提交 1 个作业文件，本次检测到 ${changedFiles.length} 个变更文件：`,
        ...changedFiles.map((file) => `  - ${file.path}`),
      ].join("\n"),
    );
  }

  const file = changedFiles[0];
  if (file.status === "D" || file.status.startsWith("R")) {
    fail("学生提交 PR 不能删除或移动作业文件；如需撤回，请联系课程维护者。");
  }
  if (!file.path.toLowerCase().endsWith(".md")) {
    fail(`提交文件必须是 Markdown（.md）：${file.path}`);
  }
}

try {
  const assignments = await loadAssignments();
  const submissions = await loadSubmissions(assignments);
  const submissionFiles = await listSubmissionFiles();

  for (const file of submissionFiles) {
    const stats = await lstat(file);
    if (!stats.isFile() || stats.isSymbolicLink()) {
      fail(`${relativePath(file)} 必须是普通 Markdown 文件，不能是符号链接。`);
    }
    if (stats.size > MAX_SUBMISSION_BYTES) {
      fail(`${relativePath(file)} 超过 ${MAX_SUBMISSION_BYTES / 1024} KB。`);
    }
  }

  const author = process.env.PR_AUTHOR?.trim();
  const association = process.env.PR_AUTHOR_ASSOCIATION;
  const changedFiles = getChangedFiles(
    process.env.GITHUB_BASE_SHA,
    process.env.GITHUB_HEAD_SHA,
  );

  validatePullRequestScope({ changedFiles, author, association });

  if (author && !isMaintainerAssociation(association)) {
    const authorSubmission = submissions.find(
      (submission) => submission.github.toLowerCase() === author.toLowerCase(),
    );
    if (!authorSubmission) {
      fail(
        `PR 中没有找到 github 为 @${author} 的提交。请确认 front matter 与目录名都使用你的 GitHub 用户名。`,
      );
    }
  }

  console.log(
    `校验通过：${assignments.length} 个作业，${submissions.length} 份提交，文件结构与元数据均有效。`,
  );
} catch (error) {
  fail(error.message);
}
