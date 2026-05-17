import type { Prospect } from "./types";

const AIARK_BASE_URL = "https://api.ai-ark.com/api/developer-portal/v1";

interface AIArkResponse {
  content?: RawAIArkContact[];
  results?: RawAIArkContact[];
  people?: RawAIArkContact[];
  totalPages?: number;
  trackId?: string;
}

interface RawAIArkContact {
  id?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  profile?: {
    first_name?: string;
    last_name?: string;
    full_name?: string;
    headline?: string;
  };
  link?: {
    linkedin?: string;
  };
  company?: {
    summary?: { name?: string };
    link?: { domain?: string; domain_ltd?: string };
  };
  position_groups?: Array<{
    profile_positions?: Array<{ title?: string }>;
  }>;
}

function cleanDomain(input: string): string {
  return input
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "")
    .trim();
}

/**
 * Find one best-match contact at the given company domain whose current title
 * matches any of the supplied target titles. AI Ark uses WORD-mode matching
 * so passing variants like "VP Sales" + "Head of Sales" broadens the search.
 *
 * Returns null if no contact matches.
 */
export async function findContactAtCompany(
  domain: string,
  titles: string[]
): Promise<Prospect | null> {
  const apiKey = process.env.AIARK_API_KEY;
  if (!apiKey) throw new Error("AIARK_API_KEY not set");

  const target = cleanDomain(domain);

  const payload = {
    account: {
      domain: { any: { include: [target] } },
    },
    contact: {
      experience: {
        latest: {
          title: { any: { include: { mode: "WORD", content: titles } } },
        },
      },
    },
    page: 0,
    size: 5,
  };

  const res = await fetch(`${AIARK_BASE_URL}/people`, {
    method: "POST",
    headers: {
      "X-TOKEN": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`AI Ark error (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as AIArkResponse;
  const contacts = data.content || data.results || data.people || [];
  if (contacts.length === 0) return null;
  return normalizeContact(contacts[0], target);
}

function normalizeContact(
  item: RawAIArkContact,
  fallbackDomain: string
): Prospect {
  const profile = item.profile || {};
  const firstName = profile.first_name || item.first_name || "";
  const lastName = profile.last_name || item.last_name || "";

  let jobTitle = "";
  const positionGroups = item.position_groups || [];
  for (const pg of positionGroups) {
    const positions = pg.profile_positions || [];
    if (positions.length > 0 && positions[0].title) {
      jobTitle = positions[0].title;
      break;
    }
  }
  if (!jobTitle) jobTitle = profile.headline || "";

  const companyObj = item.company || {};
  const companyName = companyObj.summary?.name || "";
  const companyDomain =
    companyObj.link?.domain || companyObj.link?.domain_ltd || fallbackDomain;

  return {
    firstName,
    lastName,
    email: item.email || "",
    jobTitle,
    company: companyName || fallbackDomain,
    domain: companyDomain,
    linkedinUrl: item.link?.linkedin || "",
  };
}
