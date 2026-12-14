import "dotenv/config";
import { Markup, Telegraf } from "telegraf";
import { newLead, next, summary } from "./flow.js";
import { createSheetsClient, toRow } from "./sheets.js";

const { BOT_TOKEN, ADMIN_CHAT_ID, SPREADSHEET_ID, GOOGLE_CREDENTIALS_JSON, SHEET_NAME } = process.env;
if (!BOT_TOKEN) throw new Error("BOT_TOKEN is not set (see .env.example)");

const bot = new Telegraf(BOT_TOKEN);
const sessions = new Map(); // chatId -> lead state (in memory; swap for Redis in production)

const sheets =
  SPREADSHEET_ID && GOOGLE_CREDENTIALS_JSON
    ? createSheetsClient({ spreadsheetId: SPREADSHEET_ID, credentialsJson: GOOGLE_CREDENTIALS_JSON, sheetName: SHEET_NAME })
    : null;

function keyboard(options) {
  return options ? Markup.keyboard(options.map((o) => [o])).oneTime().resize() : Markup.removeKeyboard();
}

bot.start(async (ctx) => {
  sessions.set(ctx.chat.id, newLead());
  await ctx.reply("Hi! I'll take a short request and pass it to our team. What's your name?", Markup.removeKeyboard());
});

bot.command("cancel", async (ctx) => {
  sessions.delete(ctx.chat.id);
  await ctx.reply("Request cancelled. Send /start to begin again.", Markup.removeKeyboard());
});

bot.on("text", async (ctx) => {
  const state = sessions.get(ctx.chat.id) ?? newLead();
  const result = next(state, ctx.message.text);
  sessions.set(ctx.chat.id, result.state);
  await ctx.reply(result.reply, keyboard(result.keyboard));

  if (!result.completed) return;
  sessions.delete(ctx.chat.id);
  const lead = result.state.data;

  try {
    if (sheets) await sheets.append(toRow(lead, ctx.from));
  } catch (err) {
    console.error("Could not write to Google Sheets:", err.message);
  }
  if (ADMIN_CHAT_ID) {
    const who = ctx.from.username ? `@${ctx.from.username}` : ctx.from.first_name;
    await ctx.telegram.sendMessage(ADMIN_CHAT_ID, `New lead from ${who}\n\n${summary(lead)}`);
  }
});

if (sheets) await sheets.ensureHeader();
bot.launch();
console.log(`Bot started${sheets ? " · saving leads to Google Sheets" : " · Google Sheets not configured"}`);

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
