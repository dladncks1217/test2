// 자유 질문(일반 답변)의 대화 맥락을 채팅별로 메모리에 보관한다.
// 새 문제가 출제되면 resetConversation 으로 비워진다 (다음 문제 = 새 맥락).
const store = new Map(); // chatId(string) -> [{ role, content }, ...]

// user+assistant 합쳐 최근 16개(=8턴)만 유지해 토큰/비용 폭주를 막는다.
const MAX_MESSAGES = 16;

export function getHistory(chatId) {
  return store.get(String(chatId)) ?? [];
}

export function appendTurn(chatId, userText, assistantText) {
  const key = String(chatId);
  const msgs = store.get(key) ?? [];
  msgs.push({ role: "user", content: userText });
  msgs.push({ role: "assistant", content: assistantText });
  while (msgs.length > MAX_MESSAGES) msgs.shift();
  store.set(key, msgs);
}

export function resetConversation(chatId) {
  store.delete(String(chatId));
}
