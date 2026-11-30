# D2RS 2026 Autumn · 作业提交站

这是一个完全由 Markdown 和 GitHub Pull Request 驱动的课程作业网站。学生提交 `.md` 文件，GitHub Actions 自动检查格式，合并后网站自动更新。

- 仓库：<https://github.com/D2RS-2026autumn/members>
- 网站：<https://d2rs-2026autumn.github.io/members/>

## 学生如何提交

### 推荐：网页编辑器

1. 打开作业网站，选择作业，点击“在线填写并提交”。
2. 填写 GitHub 用户名、公开姓名、标题和 Markdown 正文。
3. 页面会实时检查用户名、文件路径、正文和文件大小。
4. 点击“在 GitHub 中继续”，文件路径和内容会带入 GitHub 网页编辑器。
5. 依次点击 `Commit changes`、`Propose changes` 和创建 Pull Request。
6. 等待自动校验、AI 学习反馈和教师审核。合并后作品会自动发布。

这个过程不需要 Fork，不需要安装 Git，也不需要输入 Git 命令。学生只需要一个 GitHub 账户。

### 极简：Issue 表单

如果连 GitHub 网页编辑器也不想操作，可以打开：

<https://github.com/D2RS-2026autumn/members/issues/new?template=homework-submission.yml>

选择作业并填写内容后，`Process classroom issue` 工作流会自动：

1. 校验填写者 GitHub 用户名与 Issue 作者是否一致。
2. 在 `submissions/<GitHub用户名>/` 中生成标准 Markdown 文件。
3. 创建或更新对应的 Pull Request。
4. 在 Issue 中回复 PR 链接。

学生修改作业时只需要重新编辑同一个 Issue，机器人会更新原 PR，不需要重新创建。

Issue 全自动模式需要 GitHub Actions 拥有创建 Pull Request 的权限。组织管理员可以在组织或仓库的 Actions 设置中开启 “Allow GitHub Actions to create and approve pull requests”；也可以创建一个仅限本仓库使用、具备 Contents/Pull requests/Issues 写权限的 fine-grained token，保存为 `SUBMISSION_BOT_TOKEN` Secret。

如果没有开启该权限，机器人仍会生成并校验提交分支，并在 Issue 中提供“一键创建 PR”链接，由课程维护者完成最后一步。

### 熟悉 Git 的学生

也可以直接复制 [`templates/submission.md`](templates/submission.md)，在 `submissions/<你的GitHub用户名>/<作业ID>.md` 创建文件并发起 PR。

例如，GitHub 用户名是 `octocat`，提交第一周作业时，文件路径应为：

```text
submissions/octocat/week-01-github.md
```

### 提交文件格式

```markdown
---
assignment: week-01-github
github: octocat
studentName: 张同学
title: 我的第一次可重复分析
submittedAt: "2026-12-01T10:00:00+08:00"
---

## 问题与探索

这里是正文。
```

字段说明：

| 字段 | 要求 |
| --- | --- |
| `assignment` | 必须与 `assignments/` 中的作业 ID 和文件名一致 |
| `github` | 必须与 PR 作者和上级目录名一致，不区分大小写 |
| `studentName` | 网站上公开显示的名字，可使用昵称 |
| `title` | 本次提交的标题 |
| `submittedAt` | 带时区的 ISO 8601 时间，建议使用 `+08:00` |

## 自动校验

每次 Pull Request 会执行以下检查：

- 外部贡献者只能修改 `submissions/<自己的GitHub用户名>/` 下的 1 个 Markdown 文件。
- 不允许删除、移动或覆盖他人的提交。
- 作业 ID、路径、GitHub 用户名和 front matter 必须互相对应。
- 日期格式正确，正文不为空，文件不超过 200 KB。
- 所有提交都能完成网站生产构建。

工作流只做静态格式与范围校验，不代表内容或成绩审核。教师仍需人工 Review 后合并。

对于机器人根据 Issue 自动创建的 PR，校验脚本会通过受信任的 Issue 来源识别真实学生账户，因此仍然执行相同的目录和身份规则。

课程维护者保存在 `.github/maintainers.json` 的受保护主分支版本中。组织管理员可以修改网站和作业说明；普通学生仍只能修改自己的提交目录。新增教师时，应由现有维护者审核并更新该文件。

## AI 学习反馈

`.github/workflows/ai-feedback.yml` 可以为提交生成形成性反馈，但这是可选能力。未配置 API 密钥时，AI 步骤会直接跳过，不影响 PR 校验和网站发布。

配置方式：

1. 在 GitHub 仓库设置中创建 Actions Secret：`OPENAI_API_KEY`。
2. 可选创建 Actions Variable：`OPENAI_MODEL`，默认使用 `gpt-5.4-mini`。
3. 新建或更新作业 PR 后，工作流会在 PR 中创建或更新一条“AI 学习反馈”评论。

AI 反馈只会评论，不会修改学生文件、不会合并 PR，也不会给学生正式分数。实现使用 OpenAI Responses API；官方文档：

- [Text generation](https://developers.openai.com/api/docs/guides/text)
- [GitHub Actions workload identity federation](https://developers.openai.com/api/docs/guides/workload-identity-federation/github-actions)
- [Models](https://developers.openai.com/api/docs/models)

`pull_request_target` 只从默认分支执行受信任代码，再通过 GitHub API 读取 PR 文件内容；不会检出或执行外部 PR 中的代码。API Key 只存放在 GitHub Actions Secret 中，不会发送到浏览器。

如果组织需要更严格的生产配置，建议按 OpenAI 官方文档改用 Workload Identity Federation，避免在 GitHub 中保存长期 API Key。

## 课程成员登记

使用 [成员登记 Issue 表单](https://github.com/D2RS-2026autumn/members/issues/new?template=student-registration.yml) 可以结构化收集 GitHub 用户名、公开姓名和可选学号，避免自由回复造成格式不一致。工作流会核对 GitHub 用户名与 Issue 作者是否一致，并为成功登记添加 `registration-complete` 标签。

Issue 表单不会让数据变成私密数据。真实学号、联系方式等敏感信息应通过学校教学平台或私密表单收集，公开仓库只登记 GitHub 用户名和公开昵称。

## 添加新作业

在 `assignments/` 新建 Markdown 文件：

```markdown
---
id: week-03-topic
title: 作业标题
description: 一句简短说明，会显示在作业卡片上
due: "2027-01-11T23:59:59+08:00"
status: open
order: 3
---

## 作业说明

在这里写完整要求。
```

`status` 可选 `open`、`closed`、`draft`。`draft` 不会出现在网站中；截止时间只影响页面状态，不会阻止 PR 自动检查。

新增作业后，还需要把作业 ID 和名称加入 `.github/ISSUE_TEMPLATE/homework-submission.yml` 的作业下拉框，Issue 极简提交模式才能选择它。

## 本地开发

需要 Node.js 22 或更高版本。

```bash
npm ci
npm run dev
```

常用命令：

```bash
npm run validate  # 校验全部作业和提交
npm run build     # 生成 content.json 并构建网站
npm run check     # 一次性执行校验和构建
```

本地构建会生成 `public/content.json`，网站读取这个文件来展示作业与提交。

## 项目结构

```text
.
├── assignments/                 # 教师维护的作业说明
├── submissions/                 # 学生通过 PR 提交的 Markdown
├── templates/submission.md      # 提交模板
├── scripts/
│   ├── course-data.mjs          # Markdown 读取与数据规则
│   ├── build-content.mjs        # 生成网站数据
│   ├── validate-submissions.mjs # PR 校验
│   ├── process-issue.mjs        # Issue 自动创建 PR
│   └── ai-feedback.mjs          # 可选 AI 学习反馈
├── src/                         # React 网站
└── .github/workflows/
    ├── validate.yml             # PR 校验
    ├── process-issue.yml        # Issue 表单处理
    ├── ai-feedback.yml          # 可选 AI 反馈
    └── deploy.yml               # GitHub Pages 部署
```

## 隐私提醒

仓库和 GitHub Pages 网站都是公开的。不要把真实学号、手机号、邮箱、密钥、未脱敏数据或无权公开的材料写进提交文件。网站默认公开每份已合并提交的正文；如果课程要求匿名评分，应改用私有提交渠道，而不是仅把仓库设为私有，因为私有仓库无法直接使用免费的公开 GitHub Pages 外部分享方式。
