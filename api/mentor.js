// POST /api/mentor -> one row in the "Mentor Interest" table of the S27 base (created by tools/setup_airtable.mjs).
// Used by /mentor, the expression of interest for research mentors.
import { checkBasics, createRecord, str, MAX_LONG, S27, TABLES } from "./_airtable.js";

// Airtable field names. Keep in step with the mentor spec in tools/setup_airtable.mjs.
export const F = {
  linkedin: "LinkedIn",
  location: "Mentor from",
  background: "AI safety background",
  research: "Previous research",
  ideas: "Project ideas",
  hours: "Hours per week (preferred)",
  hoursMax: "Hours per week (max)",
  projects: "Number of projects",
  mentees: "Mentees per project",
};
export const LOCATIONS = ["In person in Toronto", "Online"];

const whole = (v) => (/^\d{1,3}$/.test(String(v ?? "").trim()) ? Number(v) : NaN);
const url = (s) => (s && !/^https?:\/\//i.test(s) ? "https://" + s : s);

export default async function handler(req, res) {
  if (checkBasics(req, res)) return;
  const b = req.body;
  const bad = (error) => res.status(400).json({ error });

  const linkedin = str(b.linkedin, 500), location = str(b.location);
  const background = str(b.background, MAX_LONG), research = str(b.research, MAX_LONG);
  if (!linkedin) return bad("LinkedIn is required");
  if (!LOCATIONS.includes(location)) return bad("Please answer: Where would you mentor from?");
  if (!background) return bad("Your background in AI safety is required");
  if (!research) return bad("Links to your previous research is required");

  const n = { hours: whole(b.hours), hoursMax: whole(b.hours_max), projects: whole(b.projects), mentees: whole(b.mentees) };
  if (Object.values(n).some((x) => !(x >= 1))) return bad("Enter a whole number of at least 1 for each number question");
  if (n.hoursMax < n.hours) return bad("Maximum hours per week can't be less than your preferred hours.");

  return createRecord(res, TABLES.mentor, {
    Name: str(b.name),
    Email: str(b.email),
    [F.linkedin]: url(linkedin),
    [F.location]: location,
    [F.background]: background,
    [F.research]: research,
    [F.ideas]: str(b.ideas, MAX_LONG),
    [F.hours]: n.hours,
    [F.hoursMax]: n.hoursMax,
    [F.projects]: n.projects,
    [F.mentees]: n.mentees,
    Source: str(b.source),
    Status: "New",
    "Submission time": new Date().toISOString(),
  }, "mentor", S27);
}
