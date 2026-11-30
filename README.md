# D2RS 2026 Autumn · 作业提交站

这是一个完全由 Markdown 和 GitHub Pull Request 驱动的课程作业网站。学生提交 `.md` 文件，GitHub Actions 自动检查格式，合并后网站自动更新。

- 仓库：<https://github.com/D2RS-2026autumn/members>
- 网站：<https://d2rs-2026autumn.github.io/members/>

## 学生如何提交

1. 打开对应的作业页面，阅读要求并复制 [`templates/submission.md`](templates/submission.md)。
2. Fork 本仓库，新建文件 `submissions/<你的GitHub用户名>/<作业ID>.md`。
3. 修改 front matter，正文使用 Markdown 完成作业。
4. 发起 Pull Request，并填写模板中的自查清单。
5. 等待 `Validate homework PR` 检查通过；教师审核合并后，作品会自动发布。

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
│   └── validate-submissions.mjs # PR 校验
├── src/                         # React 网站
└── .github/workflows/
    ├── validate.yml             # PR 校验
    └── deploy.yml               # GitHub Pages 部署
```

## 隐私提醒

仓库和 GitHub Pages 网站都是公开的。不要把真实学号、手机号、邮箱、密钥、未脱敏数据或无权公开的材料写进提交文件。网站默认公开每份已合并提交的正文；如果课程要求匿名评分，应改用私有提交渠道，而不是仅把仓库设为私有，因为私有仓库无法直接使用免费的公开 GitHub Pages 外部分享方式。

