import OpenAI from "openai";
import { getAnswer, search } from "./content.js";

const MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

// 클라이언트는 첫 호출 때 생성한다 (import 시점에 키가 없어도 죽지 않도록).
let client = null;
function getClient() {
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

const SYSTEM_PROMPT = `당신은 프론트엔드 면접 스터디를 돕는 한국어 튜터입니다.
- 사용자가 프론트엔드(JavaScript, TypeScript, React, 브라우저, CSS, 네트워크 등) 관련 질문을 하면 면접에서 답하듯 핵심을 짚어 명확하게 설명합니다.
- 가능한 한 제공된 "참고 자료"를 근거로 답하되, 부족하면 일반 지식으로 보완합니다.
- 답변은 텔레그램 메시지에 맞게 너무 길지 않게, 마크다운(굵게/목록/코드) 을 활용해 정리합니다.
- 모르면 모른다고 솔직히 말합니다.`;

/**
 * 사용자의 자유 질문에 답한다. 관련 콘텐츠를 검색해 근거로 함께 제공한다.
 * history: 같은 문제 맥락에서 오간 이전 대화(없으면 단독 답변).
 */
export async function answerQuestion(question, history = []) {
  const related = search(question, 2);
  const context = related
    .map((q) => `### ${q.title}\n${getAnswer(q)}`)
    .join("\n\n---\n\n");

  const userContent = context
    ? `참고 자료:\n${context}\n\n---\n\n질문: ${question}`
    : `질문: ${question}`;

  const res = await getClient().chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      ...history,
      { role: "user", content: userContent },
    ],
  });

  return (
    res.choices[0]?.message?.content?.trim() ??
    "죄송해요, 답변을 생성하지 못했어요. 다시 시도해 주세요."
  );
}
