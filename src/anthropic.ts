import Anthropic from "@anthropic-ai/sdk";
import type { CompanyProfile, ProspectResearch } from "./types";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MODEL_RESEARCH = "claude-sonnet-4-6";
const MODEL_FAST = "claude-haiku-4-5";

function extractText(msg: Anthropic.Message): string {
  return msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

function parseJson<T>(text: string): T {
  let s = text.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const firstBrace = s.search(/[\{\[]/);
  if (firstBrace > 0) s = s.slice(firstBrace);
  const lastBrace = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
  if (lastBrace > 0 && lastBrace < s.length - 1) s = s.slice(0, lastBrace + 1);
  return JSON.parse(s) as T;
}

/**
 * Expand a target job title into 4-6 similar titles to broaden AI Ark search.
 * "VP Sales" → ["VP Sales", "Head of Sales", "Director of Sales", "CRO", ...]
 */
export async function expandTitles(targetTitle: string): Promise<string[]> {
  const msg = await client.messages.create({
    model: MODEL_FAST,
    max_tokens: 200,
    system: `You expand a sales target title into a list of similar or equivalent titles that would reach the same decision-maker. Include the exact title, seniority variants (Director/VP/C-level), and common synonyms.

Return ONLY a valid JSON array of strings — nothing else:
["Title 1", "Title 2", "Title 3", "Title 4", "Title 5"]

4-6 titles total. No object wrapper. No markdown fences. No explanation.`,
    messages: [{ role: "user", content: targetTitle }],
  });
  const raw = extractText(msg);
  try {
    const parsed = parseJson<unknown>(raw);
    let titles: string[] = [];
    if (Array.isArray(parsed)) {
      titles = parsed.filter((t): t is string => typeof t === "string");
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      for (const v of Object.values(obj)) {
        if (Array.isArray(v)) {
          titles = v.filter((t): t is string => typeof t === "string");
          break;
        }
      }
    }
    titles = titles.map((t) => t.trim()).filter(Boolean);
    if (titles.length === 0) return [targetTitle];
    // Always include the original as fallback safety
    if (!titles.some((t) => t.toLowerCase() === targetTitle.toLowerCase())) {
      titles.unshift(targetTitle);
    }
    return titles.slice(0, 6);
  } catch {
    return [targetTitle];
  }
}

export async function consolidateCompanyProfile(
  rawMarkdown: string
): Promise<CompanyProfile> {
  const msg = await client.messages.create({
    model: MODEL_RESEARCH,
    max_tokens: 1024,
    system: `You are a B2B sales research analyst. You've been given raw website content for a company.

Extract and return a JSON object with these exact fields:
{
  "name": "string",
  "description": "1-2 sentences, plain language",
  "valueProposition": "their core value prop",
  "targetICP": "who they sell to",
  "caseStudies": ["brief summaries of any case studies or social proof found, or empty array"],
  "services": ["list of their main services or products"]
}

Return only valid JSON. No explanation, no markdown fences.`,
    messages: [{ role: "user", content: rawMarkdown.slice(0, 12000) }],
  });
  return parseJson<CompanyProfile>(extractText(msg));
}

export async function consolidateProspectProfile(
  rawMarkdown: string
): Promise<ProspectResearch> {
  const msg = await client.messages.create({
    model: MODEL_RESEARCH,
    max_tokens: 1024,
    system: `You are a B2B sales research analyst. You've been given raw website content for a prospect company.

Extract and return a JSON object with these exact fields:
{
  "companyName": "string",
  "whatTheyDo": "1-2 sentences, plain language",
  "targetCustomer": "who they sell to",
  "currentGrowthSignal": "any signal of growth, hiring, expansion, or new initiative visible on the site. If none found, return null",
  "mainChallenge": "the revenue or GTM problem this company likely has based on what they do and who they serve",
  "bestAngle": "1 sentence — the most compelling cold outreach angle given their situation"
}

Return only valid JSON. No explanation, no markdown fences.`,
    messages: [{ role: "user", content: rawMarkdown.slice(0, 12000) }],
  });
  return parseJson<ProspectResearch>(extractText(msg));
}

export async function generateEmail1(
  companyProfile: CompanyProfile,
  prospectResearch: ProspectResearch,
  firstName: string,
  jobTitle: string,
  company: string
): Promise<string> {
  const greetingNote = firstName
    ? `Open with "Hi ${firstName},\\n\\n" then jump straight into the Trigger.`
    : `No greeting. Jump straight into the Trigger.`;

  const msg = await client.messages.create({
    model: MODEL_FAST,
    max_tokens: 220,
    temperature: 0.5,
    system: `You write cold emails on behalf of ${companyProfile.name}. You write peer-to-peer, like a founder talking to another founder between sessions at an industry event.

FRAMEWORK: 4T's (strict order, 3 short paragraphs)

1. TRIGGER — One sentence. A specific signal from the research. State it like you already knew it. No "I noticed" or "I saw." Just the observation.

2. THINK — One sharp question. What revenue or GTM tension does that signal create? Poke at it. Never diagnose their internals. Never speculate on headcount or revenue.
Good: "How much pipeline is slipping while everyone's focused on [trigger]?"
Bad: "That means your team is probably stretched thin."

3. BRIDGE — Start with "Flagging this because..." or "Sharing this since..." Then ONE sentence: either the mechanism (how we actually do the work) OR a proof point (one company, one result, one timeline). Never both.

4. TALK — End with: "Mind if I share a quick look at how we'd approach this for ${company}?"

GREETING RULE: ${greetingNote}

HARD RULES:
- Under 70 words total (excluding the greeting). Count before outputting. If over, cut the Bridge sentence.
- No sign-off, no subject line
- No "just reaching out," "hope this finds you," "quick question," "I noticed," "I saw"
- No exclamation points, no em dashes
- 6th grade reading level
- Short sentences. Line breaks between paragraphs.
- Output email body only. Nothing else.`,
    messages: [
      {
        role: "user",
        content: `Write a cold email using the 4T framework.

SENDER COMPANY CONTEXT:
${JSON.stringify(companyProfile)}

PROSPECT RESEARCH:
${JSON.stringify(prospectResearch)}

PROSPECT:
- First Name: ${firstName || "(unknown)"}
- Job Title: ${jobTitle}
- Company: ${company}

Count your words. If over 70, cut the Bridge paragraph and rewrite shorter. Output the email body only.`,
      },
    ],
  });
  return extractText(msg).trim();
}

export async function generateEmail2(
  companyProfile: CompanyProfile,
  prospectResearch: ProspectResearch,
  firstName: string,
  jobTitle: string,
  company: string,
  email1: string
): Promise<string> {
  const greetingNote = firstName
    ? `Open with "Hi ${firstName},\\n\\n" then jump straight into the Problem Frame.`
    : `No greeting. Jump straight into the Problem Frame.`;

  const msg = await client.messages.create({
    model: MODEL_FAST,
    max_tokens: 220,
    temperature: 0.5,
    system: `You're writing a follow-up cold email. The prospect saw Email 1 but didn't reply. Your job is to reframe and tighten — most cold emails fail because they're too long. Yours won't.

STRUCTURE (3 short paragraphs, no labels)

1. PROBLEM FRAME — Open by anchoring to the specific dynamic of their business: state a truth about their market or situation that they'd nod at, then surface the tension it creates. No filler intro. No "I reached out earlier." Jump straight into the insight.

2. MECHANISM + PROOF (one tight paragraph) — Explain what you actually do in 1-2 plain sentences (the mechanism), then add ONE concrete proof point with a real number and timeline. Use a DIFFERENT angle than Email 1.

3. SOFT CTA — One short line. Options: "Open to a quick call?" / "Worth 15 minutes to see if this fits?" / "Want me to send a 2-minute breakdown?"

GREETING RULE: ${greetingNote}

HARD RULES:
- Under 90 words total (excluding the greeting). Count before outputting. If over, cut from the mechanism paragraph first.
- No sign-off, no subject line
- No em dashes, no jargon, no buzzwords ("synergy," "leverage," "revolutionize")
- No "I noticed," "just reaching out," "hope this finds you," "quick question," "I reached out the other day"
- 6th grade reading level
- Do not repeat the trigger or angle from Email 1
- Output email body only. Nothing else.`,
    messages: [
      {
        role: "user",
        content: `Write the follow-up email.

SENDER COMPANY CONTEXT:
${JSON.stringify(companyProfile)}

PROSPECT RESEARCH:
${JSON.stringify(prospectResearch)}

PROSPECT:
- First Name: ${firstName || "(unknown)"}
- Job Title: ${jobTitle}
- Company: ${company}

FIRST EMAIL SENT:
${email1}

Count your words. If over 90, cut from the mechanism paragraph first. Output the email body only.`,
      },
    ],
  });
  return extractText(msg).trim();
}
