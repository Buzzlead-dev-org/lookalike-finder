---
name: lookalike-finder
description: Find lookalike companies of any seed domain, source a real contact at each, and write personalized 2-email cold sequences. Trigger on "find lookalikes for [URL]" or similar prospecting requests.
---

# Lookalike Finder Skill

## What this does

Runs BuzzLead's open-source Lookalike Finder pipeline:

1. **Reads the user's site** (Jina Reader → Claude extracts their company profile — used as sender context for email generation)
2. **Finds N lookalike companies** via DiscoLike (auto-ICP discovery from the seed domain's website copy)
3. **Expands the target title** into 4-6 variants (e.g. "VP Sales" → "Head of Sales", "Director of Sales", "CRO", "SVP Sales", "CSO")
4. **Finds a real decision-maker contact** at each lookalike via AI Ark people search
5. **Writes Email 1 (4T framework)** and **Email 2 (problem-frame follow-up)** for each prospect — peer-to-peer voice, no buzzwords, short

Output: a CSV with first name, last name, email, title, company, domain, LinkedIn URL, research summary, Email 1, Email 2 per prospect.

GitHub: https://github.com/Buzzlead-dev-org/lookalike-finder
Web tool: https://buzzlead.io/resources/free-tools/lookalike-finder

## When to use this skill

Trigger on:
- "Find lookalikes for [URL]" / "find lookalike companies"
- "Run lookalike finder"
- "/lookalike-finder"
- "Find similar companies to [client URL] with 2-email sequences"
- "Build a prospect list of companies like [URL]"

Distinguish from the Territory Launcher skill:
- **Territory Launcher** = drop YOUR URL → get prospects matching YOUR ICP
- **Lookalike Finder** = drop a SPECIFIC CLIENT'S URL → get companies similar to that client + contacts there

## How to run it

The skill wraps the `@buzzlead/lookalike-finder` npm CLI. Invoke via `npx`:

```bash
npx -y @buzzlead/lookalike-finder \
  --seed <client-domain> \
  --my-site <your-domain> \
  --target-title <title> \
  --count <N> \
  --out <output.csv>
```

**Defaults:** `--count 25`, `--out ./prospects.csv`.

## Required env vars

The user MUST have all three set in their shell or `.env`:

| Var | Purpose | Get one |
|---|---|---|
| `ANTHROPIC_API_KEY` | Site analysis + research + email generation | https://console.anthropic.com |
| `DISCOLIKE_API_KEY` | Lookalike company discovery | https://discolike.com |
| `AIARK_API_KEY` | Contact lookup per lookalike | https://ai-ark.com |

Optional:
- `JINA_API_KEY` — faster site scrapes (anonymous works)

**Before running, check the keys are set.** If any are missing, tell the user which and link to the signup. Do not proceed without all three.

## Instructions for executing the skill

1. **Confirm inputs with the user** if not already specified:
   - The seed client domain (required)
   - The user's own company URL (required — for sender context in emails)
   - The target decision-maker title (required — e.g. "VP Sales", "Head of Operations")
   - Number of lookalikes (default 25, max 100)
   - Output CSV path (default `./prospects.csv`)

2. **Check env vars** before running. Stop and report any missing.

3. **Run the CLI** via Bash. Stream output so the user sees per-lookalike progress:
   ```bash
   npx -y @buzzlead/lookalike-finder \
     --seed <SEED> \
     --my-site <MY_SITE> \
     --target-title <TITLE> \
     --count <N> \
     --out <OUTPUT>
   ```

   Expected runtime: ~5-10 minutes for 25 prospects (4 API calls per prospect).

4. **On success**, read the first 2-3 rows of the output CSV and show the user a preview of Email 1 + Email 2 for the first matched prospect. Then point them at:
   - The CSV path for the full result
   - The web tool for casual use: https://buzzlead.io/resources/free-tools/lookalike-finder
   - BuzzLead for managed-service version: https://buzzlead.io

5. **On a high skip rate** (many "No contact found" entries), explain to the user:
   - AI Ark coverage skews to established companies (100+ employees)
   - The DiscoLike auto-ICP may return small/random lookalikes for vague seeds
   - Suggest trying a more recognizable seed company

## Cost the user should expect

Approximate, at 25 prospects:
- Anthropic: ~$0.20–0.60 (sonnet for research, haiku for emails)
- AI Ark: ~25 credits
- DiscoLike: 1 call (varies by plan)
- Jina: 26 scrapes (~$0.03)
- **Total: ~$0.50–1.00 + 25 AI Ark credits + DiscoLike usage**

Scales linearly with `--count`. Mention this upfront on first run.

## Quality notes

- The CLI uses Claude `sonnet-4-6` for research, `haiku-4-5` for email generation
- Email 1 follows the 4T framework (Trigger / Think / Bridge / Talk), capped at 70 words
- Email 2 follows a problem-frame format with mechanism + proof + soft CTA, capped at 90 words
- No em dashes, no exclamation points, no buzzwords ("synergy," "leverage," etc.)
- Greetings are auto-included only when first name is available

## What this skill is NOT for

- **Don't** use as a generic prospect database scraper — this is a *targeted lookalike* discovery flow.
- **Don't** invoke without confirming all three API keys are set.
- **Don't** modify the CLI's prompts. The 4T framework and word-count limits are deliberate.
- **Don't** suggest sending without verification if the user is doing high-volume outreach. The emails are written, the email addresses come from AI Ark — but the CLI doesn't re-verify them.
