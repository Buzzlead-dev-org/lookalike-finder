// @buzzlead/lookalike-finder — public API
// Pure functions for each pipeline step, plus a `runLookalike` orchestrator.

export type {
  CompanyProfile,
  Lookalike,
  Prospect,
  ProspectResearch,
  ProspectResult,
} from "./types";

export { scrapeWebsite } from "./scrape";
export { findLookalikes } from "./discolike";
export { findContactAtCompany } from "./aiark";
export {
  expandTitles,
  consolidateCompanyProfile,
  consolidateProspectProfile,
  generateEmail1,
  generateEmail2,
} from "./anthropic";
export { buildCsv } from "./utils";

import { scrapeWebsite } from "./scrape";
import { findLookalikes } from "./discolike";
import { findContactAtCompany } from "./aiark";
import {
  expandTitles,
  consolidateCompanyProfile,
  consolidateProspectProfile,
  generateEmail1,
  generateEmail2,
} from "./anthropic";
import type {
  CompanyProfile,
  Lookalike,
  Prospect,
  ProspectResearch,
  ProspectResult,
} from "./types";

export interface RunOptions {
  /** Domain of one of your best clients (the "seed" for lookalike discovery). */
  seedDomain: string;
  /** Your own company's URL — used as sender context in email generation. */
  mySiteUrl: string;
  /** Target decision-maker title at lookalike companies (e.g. "VP Sales"). */
  targetTitle: string;
  /** How many lookalike companies to find. Default 25, max 100. */
  count?: number;
  /** Employee range filter for DiscoLike as "min,max". Default "50,5000" so
   * lookalikes have AI Ark coverage. Pass "" to disable. */
  employeeRange?: string;
  /** Manual ICP statement for DiscoLike. Defaults to auto-extracted ICP. */
  icpText?: string;
  /** Optional progress callback. */
  onProgress?: (step: ProgressStep) => void;
}

export type ProgressStep =
  | { kind: "my-site"; status: "start" | "done"; data?: CompanyProfile }
  | { kind: "lookalikes"; status: "start" | "done"; data?: Lookalike[] }
  | { kind: "expand-titles"; status: "start" | "done"; data?: string[] }
  | {
      kind: "prospect";
      index: number;
      total: number;
      lookalikeDomain: string;
      status: "start" | "done" | "skipped";
      result?: ProspectResult;
    };

export interface RunResult {
  companyProfile: CompanyProfile;
  lookalikes: Lookalike[];
  expandedTitles: string[];
  results: ProspectResult[];
}

export async function runLookalike(opts: RunOptions): Promise<RunResult> {
  const { seedDomain, mySiteUrl, targetTitle, count = 25, employeeRange, icpText, onProgress } = opts;
  const tick = (s: ProgressStep) => onProgress?.(s);

  // Step 1: Build sender company profile (from user's own site)
  tick({ kind: "my-site", status: "start" });
  const mySiteMarkdown = await scrapeWebsite(mySiteUrl);
  const companyProfile = await consolidateCompanyProfile(mySiteMarkdown);
  tick({ kind: "my-site", status: "done", data: companyProfile });

  // Step 2: Find lookalike companies via DiscoLike
  tick({ kind: "lookalikes", status: "start" });
  const cappedCount = Math.max(5, Math.min(100, count));
  const lookalikes = await findLookalikes(seedDomain, {
    count: cappedCount,
    employeeRange,
    icpText,
  });
  tick({ kind: "lookalikes", status: "done", data: lookalikes });

  // Step 3: Expand target title for AI Ark
  tick({ kind: "expand-titles", status: "start" });
  const titles = await expandTitles(targetTitle);
  tick({ kind: "expand-titles", status: "done", data: titles });

  // Step 4: For each lookalike, find contact + research + emails
  const results: ProspectResult[] = [];
  for (let i = 0; i < lookalikes.length; i++) {
    const la = lookalikes[i];
    tick({
      kind: "prospect",
      index: i,
      total: lookalikes.length,
      lookalikeDomain: la.domain,
      status: "start",
    });

    try {
      const contact = await findContactAtCompany(la.domain, titles);
      if (!contact) {
        const r: ProspectResult = {
          prospect: makeEmptyProspect(la, targetTitle),
          research: null,
          email1: "",
          email2: "",
          skipped: true,
          skipReason: "No contact found matching target role",
        };
        results.push(r);
        tick({
          kind: "prospect",
          index: i,
          total: lookalikes.length,
          lookalikeDomain: la.domain,
          status: "skipped",
          result: r,
        });
        continue;
      }

      const prospectMarkdown = await scrapeWebsite(la.domain);
      const research = await consolidateProspectProfile(prospectMarkdown);
      const email1 = await generateEmail1(
        companyProfile,
        research,
        contact.firstName,
        contact.jobTitle || targetTitle,
        contact.company
      );
      const email2 = await generateEmail2(
        companyProfile,
        research,
        contact.firstName,
        contact.jobTitle || targetTitle,
        contact.company,
        email1
      );

      const r: ProspectResult = {
        prospect: contact,
        research,
        email1,
        email2,
      };
      results.push(r);
      tick({
        kind: "prospect",
        index: i,
        total: lookalikes.length,
        lookalikeDomain: la.domain,
        status: "done",
        result: r,
      });
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      const r: ProspectResult = {
        prospect: makeEmptyProspect(la, targetTitle),
        research: null,
        email1: "",
        email2: "",
        skipped: true,
        skipReason: reason,
      };
      results.push(r);
      tick({
        kind: "prospect",
        index: i,
        total: lookalikes.length,
        lookalikeDomain: la.domain,
        status: "skipped",
        result: r,
      });
    }
  }

  return { companyProfile, lookalikes, expandedTitles: titles, results };
}

function makeEmptyProspect(la: Lookalike, jobTitle: string): Prospect {
  return {
    firstName: "",
    lastName: "",
    email: "",
    jobTitle,
    company: la.name || la.domain,
    domain: la.domain,
    linkedinUrl: "",
  };
}
