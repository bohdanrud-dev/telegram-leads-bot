# Telegram leads bot

A Telegram bot for small businesses that takes client requests step by step, validates the answers, saves every lead as a row in Google Sheets and sends a notification to the team chat.

**Stack:** Node.js · Telegraf · Google Sheets API (service account) · node:test · Docker

## What the client sees

1. `/start` → name
2. Phone number (validated and normalised to `+48600123456`)
3. Service — picked from a keyboard
4. Budget — accepts `800`, `1.5k`, `$ 2 000`
5. Short task description
6. Summary with **Send** / **Start over**

`/cancel` drops the request at any point.

## What the team gets

- A new row in the `Leads` sheet: date, Telegram user, name, phone, service, budget, details, status `New`
- A message in `ADMIN_CHAT_ID` with the full request

## Project structure

```
src/flow.js    conversation state machine + validation (pure functions, fully tested)
src/sheets.js  Google Sheets client and row format
src/bot.js     Telegram wiring
test/          unit tests (node --test)
```

## Run

```bash
npm install
cp .env.example .env   # BOT_TOKEN from @BotFather, optional Google Sheets settings
npm start
npm test
```

Google Sheets setup: create a service account in Google Cloud, enable the Sheets API, download its JSON key, put the JSON on one line into `GOOGLE_CREDENTIALS_JSON`, and share the spreadsheet with the service account's email as Editor. The header row is created automatically.

Docker: `docker build -t leads-bot . && docker run --env-file .env leads-bot`

## License

MIT
