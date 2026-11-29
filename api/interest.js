// POST /api/interest -> S27 base: "Intro Fellowship Interest" (from /interest) or
// "Research Mentorship Interest" (from /interest/mentorship, which sends program=Research mentorship).
import { checkBasics, createRecord, list, str, MAX_LONG, S27, TABLES } from "./_airtable.js";

const AREAS = ["Technical AI safety", "Governance", "Philosophy"];
const ROLES = ["Mentee", "Mentor"];   // mentorship only; mentors also say what they have worked on

export default async function handler(req, res) {
  if (checkBasics(req, res)) return;
  const b = req.body;
  const program = str(b.program) || "Fellowship";
  if (!["Fellowship", "Research mentorship"].includes(program)) return res.status(400).json({ error: "Choose which program you want to hear about" });

  const base = { Name: str(b.name), Email: str(b.email), Affiliation: str(b.affiliation), Year: str(b.year),
    Source: str(b.source), "Submission time": new Date().toISOString() };     // Source: which button sent them (?from=)
  if (program === "Fellowship") return createRecord(res, TABLES.fellowship, base, "interest", S27);

  const role = str(b.role);
  const work = role === "Mentor" ? str(b.work, MAX_LONG) : "";
  if (!ROLES.includes(role)) return res.status(400).json({ error: "Please answer: Do you want to be a mentee or a mentor?" });
  if (role === "Mentor" && !work) return res.status(400).json({ error: "What have you worked on? is required" });
  return createRecord(res, TABLES.mentorship, {
    ...base, "Mentee or mentor": role, "What they have worked on": work, "Research area": list(b.areas, AREAS),
  }, "mentorship", S27);
}
