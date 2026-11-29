// POST /api/mentor -> one row in the "Mentor Applications" table of the S27 base
// (created by tools/setup_airtable.mjs). Used by /mentor.
//
// Research outputs and project ideas come in as parallel lists (output_link[] + output_desc[],
// project_title[] + project_desc[]) and are stored as readable long-text blocks.
import { checkBasics, createRecord, str, MAX, MAX_LONG, S27, TABLES } from "./_airtable.js";


// Airtable field names. Keep in step with MENTOR in tools/setup_airtable.mjs.
export const F = {
  role: "Role and organization",
  link: "LinkedIn or website",
  risks: "Risks from AI (ranked)",
  background: "AI safety background",
  outputs: "Research outputs",
  hours: "Hours per week (preferred)",
  hoursMax: "Hours per week (max)",
  projects: "Projects open to mentoring",
  mentees: "Mentees per project (preferred)",
  menteesMax: "Mentees per project (max)",
  ideas: "Project ideas",
};

const whole = (v) => (/^\d{1,3}$/.test(String(v ?? "").trim()) ? Number(v) : NaN);
const pairs = (a, b, maxA, maxB) => {
  const xs = Array.isArray(a) ? a : [], ys = Array.isArray(b) ? b : [];
  return xs.map((x, i) => [str(x, maxA), str(ys[i], maxB)]).filter(([x, y]) => x || y).slice(0, 10);
};
const url = (s) => (s && !/^https?:\/\//i.test(s) ? "https://" + s : s);

export default async function handler(req, res) {
  if (checkBasics(req, res)) return;
  const b = req.body;
  const bad = (error) => res.status(400).json({ error });

  const role = str(b.role), risks = str(b.risks, MAX_LONG), background = str(b.background, MAX_LONG);
  if (!role) return bad("Current role and organization is required");
  if (!risks) return bad("Please answer: Which risks from AI concern you most?");
  if (!background) return bad("Your background in AI safety is required");

  const outputs = pairs(b.output_link, b.output_desc, 500, 1000);
  if (!outputs.length || outputs.some(([l, d]) => !l || !d)) return bad("Add a link and a brief description for each research output");
  const ideas = pairs(b.project_title, b.project_desc, MAX, MAX_LONG);
  if (!ideas.length || ideas.some(([t, d]) => !t || !d)) return bad("Add a working title and an outline for each project idea");

  const n = { hours: whole(b.hours), hoursMax: whole(b.hours_max), projects: whole(b.projects), mentees: whole(b.mentees), menteesMax: whole(b.mentees_max) };
  if (Object.values(n).some((x) => !(x >= 1))) return bad("Enter a whole number of at least 1 for each number question");
  if (n.hoursMax < n.hours) return bad("Most hours per week you could spend can't be less than the hours you'd like to spend.");
  if (n.menteesMax < n.mentees) return bad("Most mentees per project can't be less than the number you'd prefer.");

  return createRecord(res, TABLES.mentor, {
    Name: str(b.name),
    Email: str(b.email),
    [F.role]: role,
    [F.link]: url(str(b.link, 500)),
    [F.risks]: risks,
    [F.background]: background,
    [F.outputs]: outputs.map(([l, d]) => `${url(l)}\n${d}`).join("\n\n"),
    [F.hours]: n.hours,
    [F.hoursMax]: n.hoursMax,
    [F.projects]: n.projects,
    [F.mentees]: n.mentees,
    [F.menteesMax]: n.menteesMax,
    [F.ideas]: ideas.map(([t, d], i) => `${i + 1}. ${t}\n${d}`).join("\n\n"),
    Source: str(b.source),
    Status: "New",
    "Submission time": new Date().toISOString(),
  }, "mentor", S27);
}
