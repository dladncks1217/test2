import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");

/** 공부 콘텐츠 루트 폴더 (toc.md / contents 가 들어있는 frontend 폴더) */
const CONTENT_DIR = resolve(projectRoot, process.env.CONTENT_DIR ?? "frontend");

const TOC_LINE = /^- \[(.+?)\]\(contents\/(fe-(\d+)\.md)\)/;

/** toc.md 를 파싱해 질문 목록을 만든다. 각 질문: { num, file, title } */
function loadQuestions() {
  const tocPath = join(CONTENT_DIR, "toc.md");
  const lines = readFileSync(tocPath, "utf-8").split("\n");
  const list = [];
  for (const line of lines) {
    const m = line.match(TOC_LINE);
    if (!m) continue;
    list.push({ title: m[1].trim(), file: m[2], num: Number(m[3]) });
  }
  if (list.length === 0) {
    // toc 파싱 실패 시 contents 폴더를 직접 스캔하는 폴백
    const files = readdirSync(join(CONTENT_DIR, "contents"))
      .filter((f) => /^fe-\d+\.md$/.test(f))
      .sort((a, b) => parseNum(a) - parseNum(b));
    for (const file of files) {
      list.push({ title: `Q${parseNum(file)}`, file, num: parseNum(file) });
    }
  }
  return list.sort((a, b) => a.num - b.num);
}

function parseNum(file) {
  return Number(file.match(/fe-(\d+)/)?.[1] ?? 0);
}

export const questions = loadQuestions();

const byNum = new Map(questions.map((q) => [q.num, q]));

export function getByNum(num) {
  return byNum.get(num);
}

/** 해당 질문의 정답(마크다운 본문)을 읽어온다. */
export function getAnswer(q) {
  return readFileSync(join(CONTENT_DIR, "contents", q.file), "utf-8").trim();
}

/** seen 에 없는 질문 중 랜덤으로 하나 고른다. 전부 봤으면 전체에서 랜덤. */
export function pickRandom(seen) {
  const seenSet = new Set(seen);
  const remaining = questions.filter((q) => !seenSet.has(q.num));
  const pool = remaining.length > 0 ? remaining : questions;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * 질문 텍스트와 키워드가 겹치는 콘텐츠를 점수순으로 찾는다.
 * 한국어 조사 변형(클로저"가" vs 클로저"에")에 강하도록 글자 bigram 겹침으로 매칭한다.
 */
export function search(query, limit = 3) {
  const qGrams = bigrams(query);
  if (qGrams.size === 0) return [];
  const scored = questions
    .map((q) => {
      const tGrams = bigrams(q.title);
      let score = 0;
      for (const g of qGrams) if (tGrams.has(g)) score += 1;
      return { q, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored.map((s) => s.q);
}

/** 공백/기호를 제거하고 인접 2글자 집합을 만든다. */
function bigrams(text) {
  const norm = text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const set = new Set();
  for (let i = 0; i < norm.length - 1; i++) set.add(norm.slice(i, i + 2));
  return set;
}

export { CONTENT_DIR };
