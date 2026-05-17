import type { Lookalike } from "./types";

const DISCOLIKE_BASE_URL = "https://api.discolike.com/v1";

interface RawDiscoLikeRecord {
  domain?: string;
  name?: string;
  company_name?: string;
  description?: string;
  summary?: string;
}

interface DiscoverResponse {
  results?: RawDiscoLikeRecord[];
  companies?: RawDiscoLikeRecord[];
  data?: RawDiscoLikeRecord[];
}

function stripDomain(input: string): string {
  return input
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();
}

export interface FindLookalikesOptions {
  count?: number;
  /** Employee range filter as "min,max". Default "50,5000" — biases toward
   * mid-market companies that have AI Ark people-record coverage.
   * Pass empty string to disable. */
  employeeRange?: string;
  /** Manually supplied ICP statement. If omitted, DiscoLike auto-extracts
   * one from the seed domain. */
  icpText?: string;
  /** Country filter, default "US". */
  country?: string;
}

/**
 * Discover lookalike companies for a seed domain via DiscoLike.
 *
 * Defaults bias toward mid-market companies (50-5000 employees) where the
 * downstream AI Ark contact lookup has real coverage. Override
 * employeeRange (or pass "") if you want indie/enterprise.
 */
export async function findLookalikes(
  seedDomain: string,
  countOrOpts: number | FindLookalikesOptions = 25
): Promise<Lookalike[]> {
  const apiKey = process.env.DISCOLIKE_API_KEY;
  if (!apiKey) throw new Error("DISCOLIKE_API_KEY not set");

  const opts: FindLookalikesOptions =
    typeof countOrOpts === "number" ? { count: countOrOpts } : countOrOpts;
  const count = opts.count ?? 25;

  const domain = stripDomain(seedDomain);
  const maxRecords = Math.min(Math.max(count, 5), 10000); // DiscoLike: 5..10000

  const params = new URLSearchParams({
    domain,
    max_records: String(maxRecords),
    country: opts.country ?? "US",
    exclude_leadgen: "true",
  });

  // Either provide an explicit ICP or let DiscoLike auto-extract one
  if (opts.icpText?.trim()) {
    params.set("icp_text", opts.icpText.trim());
  } else {
    params.set("auto_icp_text", "true");
  }

  // Default mid-market employee filter; "" disables; explicit value overrides
  const empRange = opts.employeeRange === undefined ? "50,5000" : opts.employeeRange;
  if (empRange) params.set("employee_range", empRange);

  const res = await fetch(`${DISCOLIKE_BASE_URL}/discover?${params}`, {
    headers: { "x-discolike-key": apiKey },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`DiscoLike error (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as DiscoverResponse | RawDiscoLikeRecord[];
  let rawResults: RawDiscoLikeRecord[];
  if (Array.isArray(data)) rawResults = data;
  else rawResults = data.results || data.companies || data.data || [];

  const seen = new Set<string>();
  const lookalikes: Lookalike[] = [];
  for (const item of rawResults) {
    const dom = item.domain || "";
    if (!dom || seen.has(dom)) continue;
    seen.add(dom);
    lookalikes.push({
      name: item.name || item.company_name || dom,
      domain: dom,
      description: item.description || item.summary || "",
    });
  }
  return lookalikes.slice(0, count);
}
