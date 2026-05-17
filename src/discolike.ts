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

/**
 * Discover lookalike companies for a seed domain via DiscoLike.
 * Uses auto_icp_text=true so DiscoLike extracts the ICP from the seed
 * domain's own website copy — no manual ICP statement needed.
 */
export async function findLookalikes(
  seedDomain: string,
  count: number = 25
): Promise<Lookalike[]> {
  const apiKey = process.env.DISCOLIKE_API_KEY;
  if (!apiKey) throw new Error("DISCOLIKE_API_KEY not set");

  const domain = stripDomain(seedDomain);
  const maxRecords = Math.min(Math.max(count, 5), 10000); // DiscoLike: 5..10000

  const params = new URLSearchParams({
    domain,
    max_records: String(maxRecords),
    auto_icp_text: "true",
    country: "US",
    exclude_leadgen: "true",
  });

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
