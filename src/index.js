import "dotenv/config";
import { Bot, InlineKeyboard } from "grammy";
import cron from "node-cron";
import { answerQuestion } from "./answer.js";
import { getAnswer, getByNum, pickRandom, questions } from "./content.js";
import { appendTurn, getHistory, resetConversation } from "./conversation.js";
import { allChatIds, getChat, markAsked, registerChat } from "./state.js";

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error(
    "❌ TELEGRAM_BOT_TOKEN 이 설정되지 않았습니다. .env 를 확인하세요.",
  );
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY) {
  console.error(
    "❌ OPENAI_API_KEY 가 설정되지 않았습니다. .env 를 확인하세요.",
  );
  process.exit(1);
}

const bot = new Bot(token);
const TG_LIMIT = 4000; // 텔레그램 메시지 한도(4096) 보다 여유있게

/** 긴 텍스트를 4000자 단위로 안전하게 쪼갠다. */
function chunk(text) {
  if (text.length <= TG_LIMIT) return [text];
  const parts = [];
  let rest = text;
  while (rest.length > TG_LIMIT) {
    let cut = rest.lastIndexOf("\n", TG_LIMIT);
    if (cut < TG_LIMIT * 0.5) cut = TG_LIMIT; // 줄바꿈이 너무 앞이면 그냥 자른다
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest.trim()) parts.push(rest);
  return parts;
}

async function sendLong(chatId, text) {
  for (const part of chunk(text)) {
    await bot.api.sendMessage(chatId, part);
  }
}

/** 문제 출제: 제목을 질문으로 보내고, 정답/다음 버튼을 붙인다. */
async function sendQuestion(chatId, q) {
  resetConversation(chatId); // 새 문제 → 자유 질문 대화 맥락 초기화
  markAsked(chatId, q.num);
  const kb = new InlineKeyboard()
    .text("📖 정답 보기", `reveal:${q.num}`)
    .text("➡️ 다음 문제", "next");
  await bot.api.sendMessage(
    chatId,
    `🧠 *오늘의 프론트엔드 문제 #${q.num}*\n\n${q.title}\n\n_먼저 스스로 답해본 뒤 정답을 확인해 보세요._`,
    { parse_mode: "Markdown", reply_markup: kb },
  );
}

const NEXT_KEYWORDS = /(다음|새\s*문제|문제\s*(줘|주세요|내))|^next$/i;

bot.command("start", async (ctx) => {
  registerChat(ctx.chat.id);
  await ctx.reply(
    [
      "👋 *프론트엔드 스터디 봇* 입니다.",
      "",
      `📚 총 ${questions.length}개의 프론트엔드 면접 질문을 함께 공부해요.`,
      "",
      "• /next — 새 문제 받기 (랜덤 출제)",
      "• 그냥 *궁금한 걸 채팅으로 보내면* 바로 답변해드려요.",
      "• 매일 *오전 9시 30분* 에 오늘의 문제를 자동으로 보내드립니다.",
      "",
      "지금 한 문제 보내볼게요 👇",
    ].join("\n"),
    { parse_mode: "Markdown" },
  );
  const chat = getChat(ctx.chat.id);
  await sendQuestion(ctx.chat.id, pickRandom(chat.seen));
});

bot.command("next", async (ctx) => {
  registerChat(ctx.chat.id);
  const chat = getChat(ctx.chat.id);
  await sendQuestion(ctx.chat.id, pickRandom(chat.seen));
});

bot.command("help", async (ctx) => {
  await ctx.reply(
    [
      "• /next — 새 문제 받기",
      "• 메시지로 질문하면 바로 답변",
      "• 매일 오전 9:30 자동 출제",
    ].join("\n"),
  );
});

// "정답 보기" 버튼
bot.callbackQuery(/^reveal:(\d+)$/, async (ctx) => {
  const num = Number(ctx.match[1]);
  const q = getByNum(num);
  await ctx.answerCallbackQuery();
  if (!q) {
    await ctx.reply("해당 문제를 찾지 못했어요.");
    return;
  }
  await sendLong(ctx.chat.id, `📖 *정답 #${num}*\n\n${q.title}`);
  await sendLong(ctx.chat.id, getAnswer(q));
  const kb = new InlineKeyboard().text("➡️ 다음 문제", "next");
  await bot.api.sendMessage(ctx.chat.id, "다음 문제로 이어가시겠어요?", {
    reply_markup: kb,
  });
});

// "다음 문제" 버튼
bot.callbackQuery("next", async (ctx) => {
  await ctx.answerCallbackQuery();
  registerChat(ctx.chat.id);
  const chat = getChat(ctx.chat.id);
  await sendQuestion(ctx.chat.id, pickRandom(chat.seen));
});

// 자유 텍스트 → 새 문제 요청이면 출제, 아니면 OpenAI 답변
bot.on("message:text", async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.startsWith("/")) return; // 미정의 커맨드 무시

  registerChat(ctx.chat.id);

  if (NEXT_KEYWORDS.test(text)) {
    const chat = getChat(ctx.chat.id);
    await sendQuestion(ctx.chat.id, pickRandom(chat.seen));
    return;
  }

  await ctx.replyWithChatAction("typing");
  try {
    const history = getHistory(ctx.chat.id);
    const prompt =
      text +
      "\n너가 한 질문에 대한 답을 한거라면, 맞는지 틀린지 애매한지 먼저 답해줘. 맞는 기준은 핵심을 이야기했거나, 전반적으로 내용의 80%이상 정답이면 정답인거야. 핵심에서 엇나간거면 틀린거고.";
    const reply = await answerQuestion(prompt, history);
    await sendLong(ctx.chat.id, reply);
    appendTurn(ctx.chat.id, text, reply); // 같은 문제 맥락에 대화 누적
  } catch (err) {
    console.error("answer error:", err);
    await ctx.reply(
      "⚠️ 답변 생성 중 오류가 났어요. 잠시 후 다시 시도해 주세요.",
    );
  }
});

// 매일 자동 푸시
const dailyCron = process.env.DAILY_CRON ?? "30 9 * * *";
const tz = process.env.TZ ?? "Asia/Seoul";
cron.schedule(
  dailyCron,
  async () => {
    const ids = allChatIds();
    console.log(`⏰ 자동 출제: ${ids.length}개 채팅`);
    for (const id of ids) {
      try {
        const chatId = Number(id);
        const chat = getChat(chatId);
        await bot.api.sendMessage(
          chatId,
          "☀️ 좋은 아침이에요! 오늘의 문제입니다.",
        );
        await sendQuestion(chatId, pickRandom(chat.seen));
      } catch (err) {
        console.error(`자동 출제 실패 (${id}):`, err);
      }
    }
  },
  { timezone: tz },
);

bot.catch((err) => console.error("bot error:", err));

await bot.api.setMyCommands([
  { command: "next", description: "새 문제 받기 (랜덤)" },
  { command: "help", description: "사용법 보기" },
]);

console.log(
  `✅ 스터디 봇 시작됨 — 질문 ${questions.length}개, 자동 출제 "${dailyCron}" (${tz})`,
);
bot.start();
