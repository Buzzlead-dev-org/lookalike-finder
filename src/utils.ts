import type { ProspectResult } from "./types";

function q(v: string | null | undefined): string {
  const s = (v ?? "").toString();
  return `"${s.replace(/"/g, '""').replace(/\r?\n/g, "\\n")}"`;
}

export function buildCsv(results: ProspectResult[]): string {
  const headers = [
    "first_name",
    "last_name",
    "email",
    "job_title",
    "company",
    "domain",
    "linkedin_url",
    "research_summary",
    "email_1",
    "email_2",
    "skipped",
    "skip_reason",
  ];
  const lines = [headers.map(q).join(",")];
  for (const r of results) {
    const research = r.research
      ? `${r.research.companyName}: ${r.research.whatTheyDo} | Signal: ${r.research.currentGrowthSignal ?? "n/a"} | Challenge: ${r.research.mainChallenge} | Angle: ${r.research.bestAngle}`
      : "";
    lines.push(
      [
        r.prospect.firstName,
        r.prospect.lastName,
        r.prospect.email,
        r.prospect.jobTitle,
        r.prospect.company,
        r.prospect.domain,
        r.prospect.linkedinUrl,
        research,
        r.email1,
        r.email2,
        r.skipped ? "yes" : "",
        r.skipReason ?? "",
      ]
        .map(q)
        .join(",")
    );
  }
  return lines.join("\n");
}
