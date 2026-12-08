import { HttpError } from "../middleware/errors.js";
// Bounded RFC-style CSV parser: commas/semicolons, quoted cells and embedded newlines.
export function parseCsv(input) {
  if (
    typeof input !== "string" ||
    Buffer.byteLength(input, "utf8") > 12000 ||
    !input.trim()
  )
    throw new HttpError(400, "Supply a non-empty CSV of at most 12 KB");
  const content = input.replace(/^\uFEFF/, "");
  const firstLine = content.split(/\r?\n/, 1)[0];
  const delimiter =
    firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const rows = [];
  let row = [],
    cell = "",
    quoted = false,
    closed = false;
  function emitCell() {
    row.push(cell.trim());
    cell = "";
    closed = false;
  }
  function emitRow() {
    emitCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  }
  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    if (quoted) {
      if (char === '"' && content[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else cell += char;
    } else if (char === '"') {
      if (cell || closed) throw new HttpError(400, "Malformed CSV quote");
      quoted = true;
    } else if (char === delimiter) emitCell();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && content[i + 1] === "\n") i++;
      emitRow();
    } else if (closed && !/\s/.test(char))
      throw new HttpError(400, "Unexpected text after quoted CSV cell");
    else if (!closed) cell += char;
  }
  if (quoted) throw new HttpError(400, "Unclosed quoted CSV cell");
  if (cell || row.length || closed) emitRow();
  if (rows.length < 2 || rows.length > 201)
    throw new HttpError(400, "Supply a header and 1–200 product rows");
  const headers = rows.shift().map((h) => h.toLowerCase());
  if (
    headers.some((h) => !h) ||
    new Set(headers).size !== headers.length ||
    headers.length > 30
  )
    throw new HttpError(
      400,
      "CSV headers must be unique and non-empty; maximum 30 columns",
    );
  if (rows.some((r) => r.length !== headers.length))
    throw new HttpError(400, "Each CSV row must match the header column count");
  return {
    headers,
    rows: rows.map((cells, i) => ({
      row: i + 2,
      values: Object.fromEntries(headers.map((h, j) => [h, cells[j]])),
    })),
  };
}
const allowedAvailability = new Set([
  "in_stock",
  "out_of_stock",
  "preorder",
  "backorder",
]);
const httpUrl = (value) => {
  try {
    const u = new URL(value);
    return (
      ["http:", "https:"].includes(u.protocol) && !u.username && !u.password
    );
  } catch {
    return false;
  }
};
export function auditFeed(csv) {
  const { headers, rows } = parseCsv(csv);
  const issues = [];
  const add = (row, field, code, message) =>
    issues.push({ row, field, code, message });
  // Deliberately limited conventional-title CSV profile. No certification claim.
  const required = [
    "id",
    "title",
    "link",
    "image_link",
    "price",
    "availability",
  ];
  for (const field of required)
    if (!headers.includes(field))
      add(
        1,
        field,
        "missing-column",
        `Voeg de kolom ${field} toe voor dit beperkte auditprofiel.`,
      );
  const ids = new Set();
  for (const { row, values: v } of rows) {
    for (const field of required)
      if (headers.includes(field) && !v[field])
        add(
          row,
          field,
          "empty-value",
          `Vul ${field} in of controleer of dit auditprofiel past.`,
        );
    if (v.id) {
      if (ids.has(v.id))
        add(
          row,
          "id",
          "duplicate-id",
          "Gebruik een unieke product-ID; controleer varianten.",
        );
      ids.add(v.id);
      if (v.id.length > 50)
        add(row, "id", "long-id", "Product-ID is langer dan 50 tekens.");
    }
    if (v.title?.length > 150)
      add(row, "title", "long-title", "Titel is langer dan 150 tekens.");
    for (const field of ["link", "image_link"])
      if (v[field] && !httpUrl(v[field]))
        add(
          row,
          field,
          "invalid-url",
          "Gebruik een HTTP(S)-URL zonder ingesloten credentials. Bereikbaarheid is niet getest.",
        );
    if (v.price && !/^(?:0|[1-9]\d*)(?:\.\d{1,2})? [A-Z]{3}$/.test(v.price))
      add(
        row,
        "price",
        "price-format",
        "Controleer formaat, bijvoorbeeld 19.95 EUR. Valutacode en landgeschiktheid zijn niet gevalideerd.",
      );
    if (v.availability && !allowedAvailability.has(v.availability))
      add(
        row,
        "availability",
        "availability-format",
        "Gebruik in_stock, out_of_stock, preorder of backorder.",
      );
  }
  return {
    profile: "basic-product-csv-v1",
    rowsChecked: rows.length,
    issueCount: issues.length,
    issues,
    source: "https://support.google.com/merchants/answer/7052112?hl=en",
    limitations: [
      "Geen volledige Google Merchant-validatie of goedkeuringsgarantie.",
      "Geen websites bezocht: prijs/voorraadmatch, afbeeldingen en URL-bereikbaarheid niet getest.",
      "Omschrijving, GTIN, varianten, verzending, landspecifieke en structured_title-regels vallen buiten dit profiel.",
      "Aangeleverde CSV wordt niet bewaard; alleen aantallen en uitvoeringsmetadata worden gelogd.",
    ],
  };
}
