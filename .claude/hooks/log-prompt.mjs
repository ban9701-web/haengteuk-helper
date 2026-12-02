// UserPromptSubmit 훅: Claude Code에 입력한 프롬프트를 docs/ai-log/prompts.md에 자동 기록한다.
// AI 활용 기록(답안지 6장)의 근거 자료로 쓴다.
// 주의: 이 훅에서 stdout으로 출력하면 Claude의 대화 맥락에 들어가므로 아무것도 출력하지 않는다.
import { appendFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  try {
    const data = JSON.parse(raw || "{}");
    let prompt = String(data.prompt ?? "").trim();
    if (!prompt) return;

    // 키처럼 보이는 문자열은 가린다
    prompt = prompt
      .replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[키 가림]")
      .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[키 가림]");
    if (prompt.length > 600) prompt = prompt.slice(0, 600) + " …(이하 생략)";

    const projectDir = process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
    const dir = join(projectDir, "docs", "ai-log");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "prompts.md");

    const time = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
    const header = existsSync(file) ? "" : "# 프롬프트 자동 기록 (훅: log-prompt.mjs)\n\n";
    const quoted = prompt.split("\n").map((l) => "> " + l).join("\n");
    appendFileSync(file, `${header}### ${time}\n${quoted}\n\n`, "utf8");
  } catch {
    // 기록 실패가 작업을 막으면 안 되므로 조용히 넘어간다
  }
});
