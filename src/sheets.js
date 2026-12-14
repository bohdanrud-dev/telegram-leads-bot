import { google } from "googleapis";

export const HEADER = ["Created at", "Telegram user", "Name", "Phone", "Service", "Budget (USD)", "Details", "Status"];

export function toRow(lead, user, now = new Date()) {
  return [
    now.toISOString(),
    user.username ? `@${user.username}` : String(user.id),
    lead.name,
    lead.phone,
    lead.service,
    lead.budget,
    lead.details,
    "New",
  ];
}

/**
 * Appends leads to a Google Sheet using a service account.
 * Share the sheet with the service account's email (Editor) first.
 */
export function createSheetsClient({ spreadsheetId, credentialsJson, sheetName = "Leads" }) {
  const credentials = JSON.parse(credentialsJson);
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });
  const range = `${sheetName}!A:H`;

  return {
    async ensureHeader() {
      const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${sheetName}!A1:H1` });
      if (!res.data.values?.length) {
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${sheetName}!A1`,
          valueInputOption: "RAW",
          requestBody: { values: [HEADER] },
        });
      }
    },
    async append(row) {
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [row] },
      });
    },
  };
}
