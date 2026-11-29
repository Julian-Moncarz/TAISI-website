// One-time Airtable setup for the site's forms. Safe to re-run: it only adds what is missing, and never
// deletes or renames anything.
//   node tools/setup_airtable.mjs            -> make the changes
//   node tools/setup_airtable.mjs --dry-run  -> only print what it would do
// Needs AIRTABLE_PAT with schema.bases:read/write on the S27 base, from the environment or .env.local.
//
// Since 2026-11-29 the program forms write to the S27 base, one table per form (see api/_airtable.js TABLES).
// The F26 Intro base's "Expression of Interest" and "Membership Applications" tables keep what was
// submitted before then. S27's "Mentor Applications" table (from the first, longer mentor form) is unused and empty. The working-professionals form still writes to the Summer Intensives
// base, and the mailing list to its own base.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { S27, TABLES } from "../api/_airtable.js";
import { QUESTIONS } from "../api/membership.js";
import { F as MF, LOCATIONS } from "../api/mentor.js";

const DRY = process.argv.includes("--dry-run");
const choices = (names) => ({ choices: names.map((name) => ({ name })) });
const DATE = { timeZone: "America/Toronto", dateFormat: { name: "iso" }, timeFormat: { name: "24hour" } };
const text = (name) => ({ name, type: "singleLineText" });
const long = (name) => ({ name, type: "multilineText" });
const whole = (name) => ({ name, type: "number", options: { precision: 0 } });
const COMMON_END = [text("Source"), { name: "Submission time", type: "dateTime", options: DATE }];

const SPECS = [
  { name: TABLES.fellowship, description: "Intro fellowship interest from taisi.ca/interest (api/interest.js).",
    fields: [text("Name"), { name: "Email", type: "email" }, text("Affiliation"), text("Year"), ...COMMON_END] },
  { name: TABLES.mentorship, description: "Research mentorship interest from taisi.ca/interest/mentorship (api/interest.js).",
    fields: [text("Name"), { name: "Email", type: "email" }, text("Affiliation"), text("Year"),
      { name: "Mentee or mentor", type: "singleSelect", options: choices(["Mentee", "Mentor"]) }, long("What they have worked on"),
      { name: "Research area", type: "multipleSelects", options: choices(["Technical AI safety", "Governance", "Philosophy"]) }, ...COMMON_END] },
  { name: TABLES.membership, description: "Membership applications from taisi.ca/membership (api/membership.js). U of T students only.",
    fields: [text("Name"), { name: "Email", type: "email" }, text("Year"), ...Object.values(QUESTIONS).map(long),
      { name: "Status", type: "singleSelect", options: choices(["New", "Interviewing", "Accepted", "Declined"]) }, ...COMMON_END] },
  { name: TABLES.mentor, description: "Mentor expressions of interest from taisi.ca/mentor (api/mentor.js).",
    fields: [text("Name"), { name: "Email", type: "email" }, { name: MF.link, type: "url" }, { name: MF.link2, type: "url" },
      { name: MF.location, type: "singleSelect", options: choices(LOCATIONS) },
      long(MF.background), long(MF.research), long(MF.ideas),
      whole(MF.hours), whole(MF.hoursMax), whole(MF.projects), whole(MF.mentees),
      { name: "Status", type: "singleSelect", options: choices(["New", "Contacted", "Interviewing", "Accepted", "Declined"]) }, ...COMMON_END] },
];

async function token() {
  if (process.env.AIRTABLE_PAT) return process.env.AIRTABLE_PAT;
  try {
    const t = readFileSync(fileURLToPath(new URL("../.env.local", import.meta.url)), "utf8");
    const m = t.match(/^\s*(?:export\s+)?AIRTABLE_PAT\s*=\s*['"]?([^'"\s]+)/m);
    if (m) return m[1];
  } catch {}
  throw new Error("AIRTABLE_PAT is not set (environment or .env.local)");
}

async function api(pat, method, path, body) {
  const r = await fetch(`https://api.airtable.com/v0/meta/bases/${S27}${path}`, {
    method, headers: { Authorization: `Bearer ${pat}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(data)}`);
  return data;
}

const pat = await token();
const { tables } = await api(pat, "GET", "/tables");
for (const spec of SPECS) {
  const t = tables.find((x) => x.name === spec.name);
  if (!t) {
    if (DRY) console.log(`would create "${spec.name}" with ${spec.fields.length} fields`);
    else { const made = await api(pat, "POST", "/tables", spec); console.log(`created "${made.name}" (${made.id})`); }
    continue;
  }
  const missing = spec.fields.filter((f) => !t.fields.some((x) => x.name === f.name));
  console.log(`found "${t.name}" (${t.id})${missing.length ? "" : ", all fields present"}`);
  for (const f of missing) {
    if (DRY) console.log(`  would add "${f.name}"`);
    else { await api(pat, "POST", `/tables/${t.id}/fields`, f); console.log(`  added "${f.name}"`); }
  }
}
