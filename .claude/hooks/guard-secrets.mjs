// PreToolUse 훅 (Write / Edit): 파일을 저장하기 직전에 키가 코드에 들어가는지 검사한다.
// 문제가 있으면 exit 2로 저장을 막고, 이유를 Claude에게 돌려준다.
// 막은 기록은 docs/ai-log/hook-events.md에 남겨 AI 활용 기록의 근거로 쓴다.
import { appendFileSync, mkdirSync } from "node:fs";
import { join, basename } from "node:path";

const read = () =>
  new Promise((resolve) => {
    let raw = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (raw += c));
    process.stdin.on("end", () => resolve(raw));
  });

function decodeJwtRole(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(Buffer.from(payload, "base64").toString("utf8")).role ?? null;
  } catch {
    return null;
  }
}

const raw = await read();
let data;
try {
  data = JSON.parse(raw || "{}");
} catch {
  process.exit(0); // 입력을 못 읽으면 작업을 막지 않는다
}

const input = data.tool_input ?? {};
const filePath = String(input.file_path ?? "");
const name = basename(filePath);

// .env 파일은 .gitignore 대상이므로 키를 써도 된다
if (name.startsWith(".env")) process.exit(0);

const texts = [input.content, input.new_string, ...(input.edits ?? []).map((e) => e.new_string)]
  .filter((t) => typeof t === "string");
const text = texts.join("\n");

const problems = [];

if (/sb_secret_[A-Za-z0-9_-]{10,}/.test(text)) {
  problems.push("Supabase secret key(sb_secret_...)가 코드에 들어 있습니다.");
}
if (/sb_publishable_[A-Za-z0-9_-]{10,}/.test(text)) {
  problems.push("Supabase publishable key 문자열이 코드에 직접 들어 있습니다. process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY를 쓰세요.");
}
for (const jwt of text.match(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g) ?? []) {
  const role = decodeJwtRole(jwt);
  problems.push(
    role === "service_role"
      ? "service_role 키(JWT)가 코드에 들어 있습니다. 이 프로젝트에서는 사용 금지입니다."
      : "JWT 형태의 키 문자열이 코드에 직접 들어 있습니다. 환경변수를 쓰세요."
  );
}
const exposed = text.match(/NEXT_PUBLIC_[A-Z0-9_]*(SERVICE|SECRET)[A-Z0-9_]*/g);
if (exposed) {
  problems.push(`${[...new Set(exposed)].join(", ")}: NEXT_PUBLIC_ 변수는 브라우저에 노출되므로 비밀 키를 넣으면 안 됩니다.`);
}

if (problems.length === 0) process.exit(0);

try {
  const projectDir = process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
  const dir = join(projectDir, "docs", "ai-log");
  mkdirSync(dir, { recursive: true });
  const time = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
  appendFileSync(
    join(dir, "hook-events.md"),
    `### ${time} — 저장 차단: ${filePath}\n${problems.map((p) => "- " + p).join("\n")}\n\n`,
    "utf8"
  );
} catch {}

process.stderr.write(
  `[guard-secrets 훅] ${filePath} 저장을 막았습니다.\n` +
    problems.map((p) => "- " + p).join("\n") +
    "\n키는 .env.local과 Vercel 환경변수에만 두고, 코드에서는 process.env로 읽으세요.\n"
);
process.exit(2);
