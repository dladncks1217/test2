# 📚 everyday-study — 프론트엔드 스터디 텔레그램 봇

`frontend/` 폴더의 프론트엔드 면접 질문(150개)을 텔레그램으로 공부하는 봇입니다.
이 저장소를 그대로 클론해 서버에 띄우면 됩니다.

- 🎲 **랜덤 출제** — `/next` 또는 "다음 문제" 버튼으로 새 문제를 받습니다. (이미 본 문제는 다 볼 때까지 안 나옵니다)
- ☀️ **매일 자동 푸시** — 매일 오전 9시 30분(Asia/Seoul)에 오늘의 문제를 자동으로 보냅니다.
- 💬 **즉답** — 아무 질문이나 채팅으로 보내면 OpenAI가 관련 자료를 참고해 바로 답변합니다.

---

## 1. 텔레그램 봇 토큰 만들기 (BotFather)

1. 텔레그램에서 [@BotFather](https://t.me/BotFather) 를 검색해 대화를 엽니다.
2. `/newbot` 입력 → 봇 이름과 username(반드시 `bot`으로 끝나야 함, 예: `my_study_bot`)을 정합니다.
3. 발급된 **토큰**(`123456:ABC-...` 형태)을 복사합니다. → `TELEGRAM_BOT_TOKEN`

> chat ID는 따로 입력하지 않아도 됩니다. 봇과 대화를 시작(`/start`)하면 자동으로 등록되어 자동 푸시 대상이 됩니다.

## 2. OpenAI API 키

1. https://platform.openai.com/api-keys 에서 키를 발급합니다. → `OPENAI_API_KEY`
2. 모델은 기본 `gpt-4o-mini` 입니다. 바꾸려면 `.env`의 `OPENAI_MODEL` 수정.

## 3. 환경변수 설정

```bash
cp .env.example .env    # 그리고 .env 에 토큰/키 입력
```

| 변수 | 설명 | 기본값 |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | BotFather 토큰 (필수) | — |
| `OPENAI_API_KEY` | OpenAI API 키 (필수) | — |
| `OPENAI_MODEL` | 답변 생성 모델 | `gpt-4o-mini` |
| `DAILY_CRON` | 자동 출제 시각 (cron) | `30 9 * * *` |
| `TZ` | 타임존 | `Asia/Seoul` |
| `CONTENT_DIR` | 콘텐츠 폴더 경로 (루트 기준) | `frontend` |

> ⚠️ `.env` 는 `.gitignore` 에 포함되어 커밋되지 않습니다. 키를 절대 커밋하지 마세요.

## 4. 실행

### 로컬

```bash
pnpm install
node index.js   # 또는 pnpm start (개발 중 자동재시작: pnpm dev)
```

### pm2 (서버 배포)

```bash
pnpm install
pm2 start ecosystem.config.cjs            # 백그라운드 실행 (빌드 단계 없음)
pm2 logs study-bot                        # 로그 확인
pm2 save && pm2 startup                   # 서버 재부팅 후 자동 기동 등록
```

비밀키는 `.env` 에 두면 앱이 dotenv 로 자동 로드합니다 (ecosystem 파일에 넣지 마세요).
봇은 **long-polling** 방식이라 포트 개방·도메인·웹훅 설정이 필요 없습니다.
출제 이력/등록 채팅은 `./data/state.json` 에 저장되어 재시작해도 유지됩니다.

실행 후 텔레그램에서 만든 봇을 찾아 **/start** 를 보내면 시작됩니다.

## 5. 사용법

| 동작 | 방법 |
| --- | --- |
| 새 문제 받기 | `/next` 또는 "다음 문제" 버튼, 또는 "다음", "새 문제 줘" 라고 채팅 |
| 정답 확인 | 문제 메시지의 "📖 정답 보기" 버튼 |
| 자유 질문 | 그냥 궁금한 내용을 채팅으로 전송 (예: "클로저가 뭐야?") |
| 자동 출제 | 매일 09:30 자동 (`.env`의 `DAILY_CRON`으로 변경) |

## 구조

```
everyday-study/                 # 저장소 루트
├── index.js                    # 메인 진입점 (node index.js → src/ 구동)
├── frontend/                   # 공부 콘텐츠 (toc.md + contents/fe-*.md 150개) — 읽기 전용, 수정 안 함
├── src/
│   ├── index.js                # 봇 진입점 (커맨드/버튼/메시지/스케줄)
│   ├── content.js              # toc.md 파싱, 문제 로드/검색 (frontend 를 그대로 읽음)
│   ├── answer.js               # OpenAI 질문 답변
│   └── state.js                # 채팅별 진행상황 저장 (data/state.json)
├── data/state.json             # 자동 생성 (등록 채팅, 출제 이력)
└── ecosystem.config.cjs        # pm2 설정
```
