/**
 * Supabase Auth 오류를 사용자에게 보여줄 한국어 문장으로 바꾼다.
 * 내부 오류 메시지는 그대로 노출하지 않는다.
 */
const MESSAGES: Record<string, string> = {
  invalid_credentials: "이메일 또는 비밀번호가 올바르지 않습니다.",
  email_not_confirmed:
    "이메일 인증이 아직 끝나지 않았습니다. 받은 메일함에서 인증 링크를 눌러 주세요.",
  user_already_exists: "이미 가입된 이메일입니다. 로그인해 주세요.",
  email_exists: "이미 가입된 이메일입니다. 로그인해 주세요.",
  weak_password:
    "비밀번호가 너무 쉽습니다. 6자 이상으로, 더 복잡하게 만들어 주세요.",
  email_address_invalid: "이메일 주소 형식이 올바르지 않습니다.",
  validation_failed: "입력한 이메일 또는 비밀번호 형식을 확인해 주세요.",
  signup_disabled: "지금은 회원가입을 받을 수 없습니다.",
  email_provider_disabled: "지금은 이메일 로그인을 사용할 수 없습니다.",
  over_request_rate_limit:
    "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
  over_email_send_rate_limit:
    "메일 발송 횟수 제한에 걸렸습니다. 잠시 후 다시 시도해 주세요.",
  user_banned: "이용이 제한된 계정입니다.",
  session_expired: "로그인이 만료되었습니다. 다시 로그인해 주세요.",
};

const DEFAULT_MESSAGE =
  "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
const NETWORK_MESSAGE =
  "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.";

export function toKoreanAuthError(error: unknown): string {
  if (!error || typeof error !== "object") return DEFAULT_MESSAGE;

  const { code, name, status } = error as {
    code?: string;
    name?: string;
    status?: number;
  };

  if (code && MESSAGES[code]) return MESSAGES[code];
  if (name === "AuthRetryableFetchError" || status === 0) {
    return NETWORK_MESSAGE;
  }
  if (status === 429) return MESSAGES.over_request_rate_limit;
  return DEFAULT_MESSAGE;
}
