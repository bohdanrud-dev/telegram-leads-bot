import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isValidPhone, newLead, next, normalizePhone, parseBudget } from "../src/flow.js";
import { HEADER, toRow } from "../src/sheets.js";

function run(answers) {
  let state = newLead();
  let last;
  for (const a of answers) {
    last = next(state, a);
    state = last.state;
  }
  return last;
}

describe("validation helpers", () => {
  it("accepts common phone formats", () => {
    for (const p of ["+48 600 123 456", "380501234567", "+1 (415) 555-0100"]) assert.ok(isValidPhone(p), p);
    for (const p of ["123", "call me", "+48 600 123 456 789 000 11"]) assert.ok(!isValidPhone(p), p);
  });

  it("normalizes phones to +digits", () => {
    assert.equal(normalizePhone("48 600-123-456"), "+48600123456");
  });

  it("parses budgets", () => {
    assert.equal(parseBudget("500"), 500);
    assert.equal(parseBudget("1.5k"), 1500);
    assert.equal(parseBudget("$ 2 000"), 2000);
    assert.equal(parseBudget("not sure"), null);
  });
});

describe("conversation flow", () => {
  it("collects a full lead and completes on Send", () => {
    const r = run(["Anna", "+48 600 123 456", "telegram bot", "1k", "Bot for booking haircuts", "Send"]);
    assert.equal(r.completed, true);
    assert.deepEqual(r.state.data, {
      name: "Anna",
      phone: "+48600123456",
      service: "Telegram bot",
      budget: 1000,
      details: "Bot for booking haircuts",
    });
  });

  it("stays on the same step after invalid input", () => {
    const r = run(["Anna", "no phone"]);
    assert.equal(r.state.step, "phone");
    assert.match(r.reply, /phone number/);
  });

  it("offers the service keyboard", () => {
    const r = run(["Anna", "+48600123456"]);
    assert.ok(r.keyboard.includes("Website"));
  });

  it("restarts on Start over", () => {
    const r = run(["Anna", "+48600123456", "Website", "300", "Landing page", "Start over"]);
    assert.equal(r.state.step, "name");
    assert.deepEqual(r.state.data, {});
  });
});

describe("sheet rows", () => {
  it("matches the header columns", () => {
    const row = toRow(
      { name: "Anna", phone: "+48600123456", service: "Website", budget: 300, details: "Landing" },
      { id: 1, username: "anna" },
      new Date("2026-12-01T10:00:00Z"),
    );
    assert.equal(row.length, HEADER.length);
    assert.equal(row[1], "@anna");
    assert.equal(row[7], "New");
  });
});
