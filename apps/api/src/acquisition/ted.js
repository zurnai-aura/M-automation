import { HttpError } from "../middleware/errors.js";
import { choice, fields, integer, text } from "../portfolio/validation.js";
import { countries, languages, services } from "./catalog.js";

const endpoint = "https://api.ted.europa.eu/v3/notices/search";
const requestedFields = [
  "publication-number",
  "procedure-identifier",
  "notice-title",
  "description-proc",
  "organisation-name-buyer",
  "organisation-identifier-buyer",
  "organisation-internet-address-buyer",
  "publication-date",
  "deadline-receipt-tender-date-lot",
  "deadline-receipt-request-date-lot",
  "buyer-country",
  "place-of-performance",
  "notice-type",
  "document-url-lot",
  "document-official-language-lot",
];
export function discoveryInput(body) {
  fields(body, ["country", "region", "language", "serviceIds", "limit"]);
  const country = choice(
    body.country || "BE",
    Object.keys(countries),
    "country",
  );
  const region = body.region
    ? text(body.region, "NUTS region", 5).toUpperCase()
    : "";
  if (
    region &&
    (!/^[A-Z]{2}[A-Z0-9]{1,3}$/.test(region) ||
      !region.startsWith(country === "GB" ? "UK" : country))
  )
    throw new HttpError(400, "Use a NUTS region in the selected country");
  const language = choice(
    body.language || "nl",
    Object.keys(languages),
    "presentation language",
  );
  const serviceIds = body.serviceIds || ["website", "automation", "software"];
  if (
    !Array.isArray(serviceIds) ||
    serviceIds.length < 1 ||
    serviceIds.length > services.length ||
    new Set(serviceIds).size !== serviceIds.length ||
    serviceIds.some((id) => !services.some((s) => s.id === id))
  )
    throw new HttpError(400, "Select known unique services");
  return {
    country,
    region,
    language,
    serviceIds,
    limit: integer(body.limit ?? 10, "Batch size", 1, 10),
  };
}
export function tedQuery(input, now = new Date()) {
  const since = new Date(+now - 180 * 86400000)
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");
  return `buyer-country = ${countries[input.country]} AND classification-cpv = 72000000 AND notice-type IN (cn-standard cn-social pin-cfc-standard) AND publication-date >= ${since}${input.region ? ` AND place-of-performance = ${input.region}*` : ""} SORT BY publication-date DESC`;
}
export function localized(value, language) {
  if (typeof value === "string") return { text: value, language: "unknown" };
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { text: "", language: "unknown" };
  const key = [
    languages[language],
    "eng",
    "nld",
    "fra",
    "deu",
    ...Object.keys(value),
  ].find((k) => value[k]);
  const raw = value[key];
  return {
    text: Array.isArray(raw)
      ? raw.join(" / ")
      : typeof raw === "string"
        ? raw
        : "",
    language:
      Object.keys(languages).find((k) => languages[k] === key) ||
      key ||
      "unknown",
  };
}
export function publicUrl(raw) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      !url.hostname.includes(".") ||
      /^(localhost|.*\.local|.*\.localhost)$/.test(url.hostname) ||
      /^[\d.:\[\]]+$/.test(url.hostname)
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
export function normalizeNotice(n, input, now = new Date()) {
  const number = n["publication-number"];
  if (typeof number !== "string" || !/^\d{1,8}-\d{4}$/.test(number))
    return null;
  if (
    !["cn-standard", "cn-social", "pin-cfc-standard"].includes(
      n["notice-type"],
    ) ||
    !n["buyer-country"]?.includes(countries[input.country])
  )
    return null;
  if (
    input.region &&
    !(n["place-of-performance"] || []).some(
      (r) => typeof r === "string" && r.startsWith(input.region),
    )
  )
    return null;
  const dates = [
    ...(n["deadline-receipt-tender-date-lot"] || []),
    ...(n["deadline-receipt-request-date-lot"] || []),
  ]
    .map((d) => (typeof d === "string" ? d.slice(0, 10) : ""))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  // Date-only evidence is conservative: no same-day deadlines, no invented deadline time.
  const openDates = dates
    .filter((d) => d > now.toISOString().slice(0, 10))
    .sort();
  if (!openDates.length) return null;
  const title = localized(n["notice-title"], input.language);
  const description = localized(n["description-proc"], input.language);
  const buyer = localized(n["organisation-name-buyer"], input.language);
  if (!buyer.text || !title.text || !description.text) return null;
  // Ignore CPV boilerplate (e.g. "IT services: software development") as need evidence.
  const requestTitle =
    title.text.split(" – ").slice(2).join(" – ") || title.text;
  const raw = `${requestTitle}\n${description.text}`;
  const matching = services.filter(
    (s) => input.serviceIds.includes(s.id) && s.terms.test(raw),
  );
  if (!matching.length) return null;
  // One primary category, plus all transparent text matches. This is relevance, not sales qualification.
  const primary =
    matching.find((s) => s.terms.test(requestTitle)) || matching[0];
  const website = publicUrl(n["organisation-internet-address-buyer"]?.[0]);
  const sourceUrl = `https://ted.europa.eu/${input.language}/notice/-/detail/${number}`;
  const procedure =
    typeof n["procedure-identifier"] === "string"
      ? n["procedure-identifier"].slice(0, 100)
      : number;
  return {
    externalId: number,
    procedureId: procedure,
    sourceKey: `ted:${procedure}`,
    companyName: buyer.text.slice(0, 300),
    website,
    country: input.country,
    region: (n["place-of-performance"] || [])
      .filter((r) => typeof r === "string")
      .slice(0, 20),
    language: description.language,
    languageBasis:
      "notice language; company communication preference unverified",
    source: {
      id: "ted",
      url: sourceUrl,
      externalId: number,
      publishedAt: n["publication-date"]?.slice(0, 10) || null,
      retrievedAt: now.toISOString(),
      type: "public-request",
      verified: true,
    },
    evidence: [
      {
        id: `ted-${number}`,
        kind: "published-request",
        note: title.text.slice(0, 1800),
        excerpt: description.text.slice(0, 1800),
        truncated: description.text.length > 1800,
        sourceUrl,
        capturedAt: now.toISOString(),
        provenance: "official-api",
      },
    ],
    need: description.text.slice(0, 1800),
    serviceId: primary.id,
    matchedServices: matching.map((s) => s.id),
    qualification: "evidence-screened",
    qualificationNote:
      "Published demand and future deadline verified. Budget, eligibility, scope and capacity require owner review; not a sales-qualified buyer.",
    deadline: openDates[0],
    deadlines: [...new Set(openDates)],
    estimatedProjectValueCents: null,
    estimateBasis: null,
    fit: "review-required",
    risks: [
      "Public procurement may require references, turnover, insurance and a full delivery team.",
      "A small pilot may not be an admissible response; verify lots, specifications and subcontracting rules.",
      "No private/sensitive systems, medical data or production access without separate authorization.",
    ],
    permittedContactMethods: [],
    contactReview:
      "Use only the official procurement procedure after reviewing its rules; no marketing permission inferred.",
    conversionStatus: "new",
    optedOut: false,
    communicationHistory: [],
    nextAction:
      "Read specifications, check eligibility and deadline; reject if unsuitable or assess a permitted partner route.",
    documentsUrl: publicUrl(n["document-url-lot"]?.[0]),
  };
}
export class TedDiscoverySource {
  constructor({ fetchImpl = fetch } = {}) {
    this.fetch = fetchImpl;
  }
  async discover(input, now = new Date()) {
    const query = tedQuery(input, now);
    let response;
    try {
      response = await this.fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent":
            "IncomeAutomationHub/0.1 (private research; bounded manual requests)",
        },
        redirect: "error",
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          query,
          fields: requestedFields,
          page: 1,
          limit: 100,
          scope: "ACTIVE",
          onlyLatestVersions: true,
          paginationMode: "PAGE_NUMBER",
        }),
      });
    } catch {
      throw new HttpError(
        502,
        "TED unavailable; no leads imported. Try later without automatic retries.",
      );
    }
    if (!response.ok)
      throw new HttpError(
        response.status === 429 ? 429 : 502,
        "TED rejected the search; respect provider limits and try later.",
      );
    const reader = response.body.getReader();
    let size = 0,
      chunks = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 4000000) {
          await reader.cancel();
          throw new Error("size");
        }
        chunks.push(Buffer.from(value));
      }
    } catch {
      throw new HttpError(
        502,
        "TED response incomplete or too large; no leads imported.",
      );
    }
    let data;
    try {
      data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new HttpError(502, "Invalid TED response");
    }
    if (!Array.isArray(data.notices) || data.timedOut)
      throw new HttpError(502, "Incomplete TED search; no leads imported");
    const seen = new Set();
    const candidates = data.notices
      .map((n) => normalizeNotice(n, input, now))
      .filter(Boolean)
      .filter((n) => {
        if (seen.has(n.sourceKey)) return false;
        seen.add(n.sourceKey);
        return true;
      });
    // Round-robin categories prevents one broad term from occupying the whole first batch.
    const selected = [];
    while (selected.length < input.limit && candidates.length)
      for (const id of input.serviceIds) {
        const i = candidates.findIndex((n) => n.serviceId === id);
        if (i >= 0 && selected.length < input.limit)
          selected.push(candidates.splice(i, 1)[0]);
      }
    return {
      leads: selected,
      query,
      scanned: data.notices.length,
      total: data.totalNoticeCount ?? null,
      fetchedAt: now.toISOString(),
    };
  }
}
