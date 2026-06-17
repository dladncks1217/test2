import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(__dirname, "..", "data");
const stateFile = join(dataDir, "state.json");

// state 구조: { chats: { [chatId]: { seen: number[], last?: number } } }
let state = { chats: {} };

function load() {
  if (existsSync(stateFile)) {
    try {
      state = JSON.parse(readFileSync(stateFile, "utf-8"));
    } catch {
      state = { chats: {} };
    }
  }
}

function persist() {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
}

load();

export function getChat(chatId) {
  const key = String(chatId);
  if (!state.chats[key]) state.chats[key] = { seen: [] };
  return state.chats[key];
}

/** 채팅을 등록한다 (자동 푸시 대상에 포함). */
export function registerChat(chatId) {
  getChat(chatId);
  persist();
}

export function markAsked(chatId, num) {
  const chat = getChat(chatId);
  if (!chat.seen.includes(num)) chat.seen.push(num);
  chat.last = num;
  persist();
}

export function allChatIds() {
  return Object.keys(state.chats);
}
