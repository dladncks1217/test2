// pm2 설정 — `pnpm build` 후 `pm2 start ecosystem.config.cjs`
// 비밀키는 여기 두지 말고 .env 에 두세요 (앱이 dotenv 로 자동 로드).
module.exports = {
  apps: [
    {
      name: "study-bot",
      script: "index.js",
      instances: 1,
      autorestart: true,
      max_restarts: 10,
      env: {
        NODE_ENV: "production",
        TZ: "Asia/Seoul",
      },
    },
  ],
};
