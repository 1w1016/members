import { useEffect, useMemo, useState, type ReactNode } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import type { Assignment, SiteContent, Submission } from "./types";

marked.setOptions({ gfm: true, breaks: false });

const DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "short",
  day: "numeric",
});

type Filter = "all" | "open" | "closed";

function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
}: {
  name:
    | "arrow"
    | "book"
    | "check"
    | "chevron"
    | "clock"
    | "file"
    | "github"
    | "pr"
    | "search"
    | "users"
    | "x";
  size?: number;
  strokeWidth?: number;
}) {
  const paths: Record<typeof name, ReactNode> = {
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    book: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h6" />
      </>
    ),
    github: (
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3.3-.4 6.8-1.6 6.8-7.3A5.7 5.7 0 0 0 19.3 3 5.3 5.3 0 0 0 19.1 0S18.4-.2 15 1.5a13.4 13.4 0 0 0-7 0C4.6-.2 3.9 0 3.9 0a5.3 5.3 0 0 0-.2 3A5.7 5.7 0 0 0 2.2 7c0 5.7 3.5 6.9 6.8 7.3A4.8 4.8 0 0 0 8 18v4" />
    ),
    pr: (
      <>
        <circle cx="6" cy="5" r="2" />
        <circle cx="6" cy="19" r="2" />
        <circle cx="18" cy="19" r="2" />
        <path d="M6 7v10M18 17V9a3 3 0 0 0-3-3h-4" />
        <path d="m13 8-2-2 2-2" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    x: <path d="m6 6 12 12M18 6 6 18" />,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function Markdown({ source }: { source: string }) {
  const html = useMemo(() => {
    const parsed = marked.parse(source) as string;
    return DOMPurify.sanitize(parsed, { USE_PROFILES: { html: true } });
  }, [source]);

  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

function formatDate(value: string) {
  return DATE_FORMATTER.format(new Date(value));
}

function formatShortDate(value: string) {
  return SHORT_DATE_FORMATTER.format(new Date(value));
}

function isAssignmentOpen(assignment: Assignment, now = Date.now()) {
  return assignment.status === "open" && new Date(assignment.due).getTime() >= now;
}

function isLate(submission: Submission, assignment: Assignment) {
  return new Date(submission.submittedAt).getTime() > new Date(assignment.due).getTime();
}

function encodePath(filePath: string) {
  return filePath.split("/").map(encodeURIComponent).join("/");
}

function parseRoute() {
  const match = /^#\/assignment\/([a-z0-9-]+)$/u.exec(window.location.hash);
  return match?.[1] ?? "";
}

function goHome() {
  window.location.hash = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function App() {
  const [content, setContent] = useState<SiteContent | null>(null);
  const [error, setError] = useState("");
  const [routeAssignment, setRouteAssignment] = useState(parseRoute);
  const [activeSubmission, setActiveSubmission] = useState<Submission | null>(null);

  useEffect(() => {
    const onRouteChange = () => {
      setRouteAssignment(parseRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onRouteChange);
    return () => window.removeEventListener("hashchange", onRouteChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch(`${import.meta.env.BASE_URL}content.json`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`无法加载课程内容（HTTP ${response.status}）`);
        }
        return response.json() as Promise<SiteContent>;
      })
      .then((data) => {
        if (!cancelled) {
          setContent(data);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "课程内容加载失败");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("modal-open", Boolean(activeSubmission));
    return () => document.body.classList.remove("modal-open");
  }, [activeSubmission]);

  useEffect(() => {
    if (!content) {
      return;
    }
    const assignment = content.assignments.find((item) => item.id === routeAssignment);
    document.title = assignment
      ? `${assignment.title} · ${content.config.title}`
      : `${content.config.title} · ${content.config.subtitle}`;
  }, [content, routeAssignment]);

  if (error) {
    return (
      <div className="status-page">
        <div className="status-mark">!</div>
        <h1>页面暂时无法加载</h1>
        <p>{error}</p>
        <button className="button button-dark" onClick={() => window.location.reload()}>
          重新加载
        </button>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="status-page loading-page">
        <div className="loading-mark">
          <span />
          <span />
          <span />
        </div>
        <p>正在整理课程作业…</p>
      </div>
    );
  }

  const assignment = content.assignments.find((item) => item.id === routeAssignment);
  const repositoryUrl = `https://github.com/${content.config.repository}`;

  return (
    <div className="app-shell">
      <SiteHeader content={content} repositoryUrl={repositoryUrl} />
      {routeAssignment ? (
        <AssignmentPage
          assignment={assignment}
          content={content}
          repositoryUrl={repositoryUrl}
          onOpenSubmission={setActiveSubmission}
        />
      ) : (
        <Home content={content} repositoryUrl={repositoryUrl} />
      )}
      <SiteFooter content={content} repositoryUrl={repositoryUrl} />
      {activeSubmission && (
        <SubmissionModal
          submission={activeSubmission}
          assignment={content.assignments.find(
            (item) => item.id === activeSubmission.assignment,
          )}
          repositoryUrl={repositoryUrl}
          onClose={() => setActiveSubmission(null)}
        />
      )}
    </div>
  );
}

function SiteHeader({
  content,
  repositoryUrl,
}: {
  content: SiteContent;
  repositoryUrl: string;
}) {
  const goToGuide = () => {
    if (window.location.hash && window.location.hash !== "#submit-guide") {
      window.location.hash = "";
    }
    window.setTimeout(() => {
      document.getElementById("submit-guide")?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={goHome} aria-label="返回首页">
          <span className="brand-mark">D2</span>
          <span className="brand-copy">
            <strong>{content.config.shortTitle}</strong>
            <small>{content.config.subtitle}</small>
          </span>
        </button>
        <nav className="main-nav" aria-label="主导航">
          <button onClick={goHome}>作业列表</button>
          <button onClick={goToGuide}>提交指南</button>
          <a
            href={repositoryUrl}
            target="_blank"
            rel="noreferrer"
            className="repo-link"
            aria-label="打开 GitHub 仓库"
          >
            <Icon name="github" size={17} />
            <span>GitHub</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

function Home({ content, repositoryUrl }: { content: SiteContent; repositoryUrl: string }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const now = Date.now();
  const openCount = content.assignments.filter((assignment) =>
    isAssignmentOpen(assignment, now),
  ).length;
  const contributorCount = new Set(content.submissions.map((item) => item.github)).size;
  const filteredAssignments = content.assignments.filter((assignment) => {
    const matchesSearch = `${assignment.title} ${assignment.description}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const open = isAssignmentOpen(assignment, now);
    const matchesFilter =
      filter === "all" || (filter === "open" && open) || (filter === "closed" && !open);
    return matchesSearch && matchesFilter;
  });

  return (
    <main>
      <section className="hero">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">
              <span />
              {content.config.semester} · HOMEWORK
            </p>
            <h1>
              把每次思考，
              <br />
              <em>认真交给世界。</em>
            </h1>
            <p className="hero-lead">{content.config.description}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#assignments">
                查看课程作业
                <Icon name="arrow" size={17} />
              </a>
              <a className="text-link" href="#submit-guide">
                了解提交流程
              </a>
            </div>
          </div>
          <WorkflowIllustration />
        </div>
        <div className="hero-stats">
          <Stat value={String(content.assignments.length).padStart(2, "0")} label="课程作业" />
          <Stat value={String(openCount).padStart(2, "0")} label="正在开放" />
          <Stat value={String(content.submissions.length).padStart(2, "0")} label="已合并提交" />
          <Stat value={String(contributorCount).padStart(2, "0")} label="参与同学" />
        </div>
      </section>

      <section className="content-section assignments-section" id="assignments">
        <div className="section-heading">
          <div>
            <p className="section-kicker">ASSIGNMENTS</p>
            <h2>课程作业</h2>
          </div>
          <p>选择一个作业，阅读要求后通过 Pull Request 提交。</p>
        </div>
        <div className="assignment-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="作业状态筛选">
            {(
              [
                ["all", "全部"],
                ["open", "进行中"],
                ["closed", "已截止"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={filter === value}
                className={filter === value ? "active" : ""}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Icon name="search" size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索作业…"
              aria-label="搜索作业"
            />
          </label>
        </div>
        {filteredAssignments.length ? (
          <div className="assignment-grid">
            {filteredAssignments.map((assignment, index) => (
              <AssignmentCard key={assignment.id} assignment={assignment} index={index} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="book" size={28} />
            <h3>没有找到匹配的作业</h3>
            <p>换一个关键词或状态试试。</p>
          </div>
        )}
      </section>

      <SubmitGuide repositoryUrl={repositoryUrl} />
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function WorkflowIllustration() {
  return (
    <div className="workflow-art" aria-label="提交步骤：编写 Markdown、发起 PR、自动校验、合并发布">
      <div className="workflow-orbit" />
      <div className="workflow-card workflow-card-main">
        <div className="file-window-head">
          <span className="window-dots">
            <i />
            <i />
            <i />
          </span>
          <span>homework.md</span>
          <Icon name="file" size={14} />
        </div>
        <div className="code-lines">
          <span className="code-line line-label"># 我的作业</span>
          <span className="code-line" />
          <span className="code-line short" />
          <span className="code-line tiny" />
        </div>
        <div className="file-window-foot">
          <span>Markdown</span>
          <span className="commit-ready">
            <i />
            Ready to commit
          </span>
        </div>
      </div>
      <div className="workflow-card workflow-card-pr">
        <div className="pr-icon">
          <Icon name="pr" size={20} />
        </div>
        <div>
          <strong>Pull Request</strong>
          <span>提交作业更改</span>
        </div>
        <div className="pr-status">Open</div>
      </div>
      <div className="workflow-note">
        <span className="check-round">
          <Icon name="check" size={14} strokeWidth={2.4} />
        </span>
        <div>
          <strong>自动检查通过</strong>
          <span>可以合并并发布</span>
        </div>
      </div>
    </div>
  );
}

function AssignmentCard({ assignment, index }: { assignment: Assignment; index: number }) {
  const open = isAssignmentOpen(assignment);
  return (
    <a className="assignment-card" href={`#/assignment/${assignment.id}`}>
      <div className="card-number">{String(index + 1).padStart(2, "0")}</div>
      <div className="card-topline">
        <span className={`status-pill ${open ? "status-open" : "status-closed"}`}>
          <i />
          {open ? "进行中" : "已截止"}
        </span>
        <span className="submission-count">
          <Icon name="users" size={15} />
          {assignment.submissionCount} 份提交
        </span>
      </div>
      <h3>{assignment.title}</h3>
      <p>{assignment.description}</p>
      <div className="card-footer">
        <span>
          <Icon name="clock" size={15} />
          {formatShortDate(assignment.due)} 截止
        </span>
        <span className="round-arrow">
          <Icon name="arrow" size={17} />
        </span>
      </div>
    </a>
  );
}

function SubmitGuide({ repositoryUrl }: { repositoryUrl: string }) {
  const steps = [
    {
      number: "01",
      title: "准备文件",
      text: "复制提交模板，按格式填写自己的作业内容。",
    },
    {
      number: "02",
      title: "放到自己的目录",
      text: "文件路径为 submissions/你的GitHub用户名/作业ID.md。",
    },
    {
      number: "03",
      title: "发起 Pull Request",
      text: "确认只修改自己的文件，然后提交 PR。",
    },
    {
      number: "04",
      title: "等待校验与合并",
      text: "自动检查通过、教师审核合并后，网站会更新。",
    },
  ];

  return (
    <section className="submit-guide" id="submit-guide">
      <div className="guide-inner">
        <div className="guide-heading">
          <p className="section-kicker">HOW TO SUBMIT</p>
          <h2>四步完成提交</h2>
          <p>不需要数据库，也不需要后台账号。你的提交过程会被 Git 完整记录。</p>
          <a className="button button-light" href={repositoryUrl} target="_blank" rel="noreferrer">
            <Icon name="github" size={17} />
            前往 GitHub 仓库
          </a>
        </div>
        <ol className="guide-steps">
          {steps.map((step) => (
            <li key={step.number}>
              <span>{step.number}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function AssignmentPage({
  assignment,
  content,
  repositoryUrl,
  onOpenSubmission,
}: {
  assignment?: Assignment;
  content: SiteContent;
  repositoryUrl: string;
  onOpenSubmission: (submission: Submission) => void;
}) {
  if (!assignment) {
    return (
      <main className="not-found">
        <p className="section-kicker">404 / NOT FOUND</p>
        <h1>这个作业不存在</h1>
        <p>它可能尚未发布，或者链接已经失效。</p>
        <button className="button button-dark" onClick={goHome}>
          返回作业列表
        </button>
      </main>
    );
  }

  const submissions = content.submissions.filter(
    (submission) => submission.assignment === assignment.id,
  );
  const open = isAssignmentOpen(assignment);
  const pathHint = `submissions/<你的GitHub用户名>/${assignment.id}.md`;

  return (
    <main className="assignment-page">
      <div className="assignment-hero">
        <button className="back-link" onClick={goHome}>
          <span>←</span>
          全部作业
        </button>
        <div className="assignment-heading-row">
          <div>
            <span className={`status-pill ${open ? "status-open" : "status-closed"}`}>
              <i />
              {open ? "正在开放" : "已截止"}
            </span>
            <h1>{assignment.title}</h1>
            <p>{assignment.description}</p>
          </div>
          <div className="due-card">
            <span>截止时间</span>
            <strong>{formatDate(assignment.due)}</strong>
            <small>北京时间 · UTC+8</small>
          </div>
        </div>
      </div>

      <div className="assignment-layout">
        <article className="instruction-panel">
          <div className="panel-title">
            <Icon name="book" size={19} />
            <span>作业说明</span>
          </div>
          <Markdown source={assignment.instructionsMarkdown} />
        </article>

        <aside className="submission-panel">
          <div className="panel-title">
            <Icon name="users" size={19} />
            <span>已提交作品</span>
            <b>{submissions.length}</b>
          </div>
          <div className="submission-list">
            {submissions.length ? (
              submissions.map((submission) => (
                <button
                  key={submission.path}
                  className="submission-item"
                  onClick={() => onOpenSubmission(submission)}
                >
                  <span className="avatar">{submission.studentName.slice(0, 1)}</span>
                  <span className="submission-copy">
                    <strong>{submission.studentName}</strong>
                    <small>@{submission.github}</small>
                  </span>
                  <span className="submission-time">
                    {formatShortDate(submission.submittedAt)}
                    {isLate(submission, assignment) && <i>迟交</i>}
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              ))
            ) : (
              <div className="submission-empty">
                <div>
                  <Icon name="file" size={24} />
                </div>
                <h3>等待第一份提交</h3>
                <p>合并 PR 后，作品会自动出现在这里。</p>
              </div>
            )}
          </div>
          <div className="submit-card">
            <span>准备提交？</span>
            <code>{pathHint}</code>
            <a href={`${repositoryUrl}/blob/main/templates/submission.md`} target="_blank" rel="noreferrer">
              复制提交模板
              <Icon name="arrow" size={16} />
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}

function SubmissionModal({
  submission,
  assignment,
  repositoryUrl,
  onClose,
}: {
  submission: Submission;
  assignment?: Assignment;
  repositoryUrl: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <article
        className="submission-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p>
              @{submission.github}
              <span>·</span>
              {formatDate(submission.submittedAt)}
            </p>
            <h2 id="submission-title">{submission.title}</h2>
            {assignment && <small>课程作业：{assignment.title}</small>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="modal-body">
          <Markdown source={submission.bodyMarkdown} />
        </div>
        <div className="modal-foot">
          <span>提交者：{submission.studentName}</span>
          <a
            href={`${repositoryUrl}/blob/main/${encodePath(submission.path)}`}
            target="_blank"
            rel="noreferrer"
          >
            在 GitHub 查看源文件
            <Icon name="arrow" size={15} />
          </a>
        </div>
      </article>
    </div>
  );
}

function SiteFooter({
  content,
  repositoryUrl,
}: {
  content: SiteContent;
  repositoryUrl: string;
}) {
  return (
    <footer className="site-footer">
      <div>
        <span className="footer-mark">D2</span>
        <p>
          <strong>{content.config.title}</strong>
          <span>{content.config.subtitle}</span>
        </p>
      </div>
      <p>Markdown × Git × GitHub Pages</p>
      <a href={repositoryUrl} target="_blank" rel="noreferrer">
        <Icon name="github" size={16} />
        {content.config.repository}
      </a>
    </footer>
  );
}

export default App;
