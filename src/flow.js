/**
 * Conversation logic for collecting a lead, kept free of Telegram and Google
 * code so it can be unit-tested. Each step takes the current state and the
 * user's text and returns the next state plus the reply to send.
 */

export const SERVICES = ["Website", "Telegram bot", "Online store", "Automation", "Other"];

export const STEPS = ["name", "phone", "service", "budget", "details", "confirm", "done"];

const PHONE_RE = /^\+?[0-9][0-9\s\-()]{7,18}$/;

export function normalizePhone(raw) {
  const digits = raw.replace(/[^\d+]/g, "");
  return digits.startsWith("+") ? digits : `+${digits}`;
}

export function isValidPhone(raw) {
  if (!PHONE_RE.test(raw.trim())) return false;
  const n = raw.replace(/\D/g, "").length;
  return n >= 9 && n <= 15;
}

export function parseBudget(raw) {
  const m = raw.replace(/\s/g, "").replace(",", ".").match(/(\d+(?:\.\d+)?)(k)?/i);
  if (!m) return null;
  const value = Number(m[1]) * (m[2] ? 1000 : 1);
  return value > 0 && value < 10_000_000 ? Math.round(value) : null;
}

export function newLead() {
  return { step: "name", data: {} };
}

export function summary(d) {
  return [
    `Name: ${d.name}`,
    `Phone: ${d.phone}`,
    `Service: ${d.service}`,
    `Budget: $${d.budget}`,
    `Details: ${d.details}`,
  ].join("\n");
}

/** Returns { state, reply, keyboard?, completed? } */
export function next(state, text) {
  const input = (text ?? "").trim();
  const data = { ...state.data };

  switch (state.step) {
    case "name":
      if (input.length < 2 || input.length > 60) {
        return { state, reply: "Please enter your name (2–60 characters)." };
      }
      data.name = input;
      return { state: { step: "phone", data }, reply: `Nice to meet you, ${input}! What phone number can we call you on?` };

    case "phone":
      if (!isValidPhone(input)) {
        return { state, reply: "That doesn't look like a phone number. Example: +48 600 123 456" };
      }
      data.phone = normalizePhone(input);
      return { state: { step: "service", data }, reply: "What do you need?", keyboard: SERVICES };

    case "service": {
      const match = SERVICES.find((s) => s.toLowerCase() === input.toLowerCase());
      if (!match) return { state, reply: "Please choose one of the options below.", keyboard: SERVICES };
      data.service = match;
      return { state: { step: "budget", data }, reply: "What is your approximate budget in USD? (e.g. 500 or 1.5k)" };
    }

    case "budget": {
      const budget = parseBudget(input);
      if (budget === null) return { state, reply: "Please enter a number, for example 800 or 2k." };
      data.budget = budget;
      return { state: { step: "details", data }, reply: "Briefly describe the task (deadline, links, anything important)." };
    }

    case "details":
      if (input.length < 5) return { state, reply: "Please add a few more words about the task." };
      data.details = input.slice(0, 1000);
      return {
        state: { step: "confirm", data },
        reply: `Please check your request:\n\n${summary(data)}\n\nSend it?`,
        keyboard: ["Send", "Start over"],
      };

    case "confirm":
      if (/^send$/i.test(input)) {
        return { state: { step: "done", data }, reply: "Thank you! We'll get back to you within one business day.", completed: true };
      }
      if (/^start over$/i.test(input)) {
        return { state: newLead(), reply: "No problem, let's start again. What's your name?" };
      }
      return { state, reply: "Tap “Send” or “Start over”.", keyboard: ["Send", "Start over"] };

    default:
      return { state: newLead(), reply: "Let's start a new request. What's your name?" };
  }
}
