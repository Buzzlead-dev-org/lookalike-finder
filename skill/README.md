# Lookalike Finder — Claude Skill

The Claude Skill version of [Lookalike Finder](https://github.com/Buzzlead-dev-org/lookalike-finder). Say *"find lookalikes for vodacleaning.com with 25 VP Operations contacts"* in any Claude chat and Claude runs the full pipeline end-to-end.

> Two install paths depending on which Claude surface you use.

---

## Option 1 — `claude.ai` (web)

1. **Download the skill bundle:**
   [↓ lookalike-finder-skill.zip](https://buzzlead.io/downloads/lookalike-finder-skill.zip)
   (~5 KB)

2. **Upload in claude.ai:**
   Settings → Customize → Skills → **Upload a skill** → select the ZIP.

3. **Use it:**
   In any chat: *"find lookalikes for vodacleaning.com, target VP Operations, 25 prospects"*

---

## Option 2 — Claude Code (terminal)

One-line install:

```bash
mkdir -p ~/.claude/skills/lookalike-finder && \
  curl -L https://raw.githubusercontent.com/Buzzlead-dev-org/lookalike-finder/main/skill/SKILL.md \
  -o ~/.claude/skills/lookalike-finder/SKILL.md
```

Restart Claude Code.

---

## API keys

The skill calls the [`@buzzlead/lookalike-finder`](https://www.npmjs.com/package/@buzzlead/lookalike-finder) CLI, which needs three keys:

| Var | Purpose | Get one |
|---|---|---|
| `ANTHROPIC_API_KEY` | Site analysis + research + email gen | https://console.anthropic.com |
| `DISCOLIKE_API_KEY` | Lookalike company discovery | https://discolike.com |
| `AIARK_API_KEY` | Contact lookup per lookalike | https://ai-ark.com |

---

## See also

- npm: [`@buzzlead/lookalike-finder`](https://www.npmjs.com/package/@buzzlead/lookalike-finder)
- Web tool: [buzzlead.io/resources/free-tools/lookalike-finder](https://buzzlead.io/resources/free-tools/lookalike-finder)
- Skill landing: [buzzlead.io/resources/free-tools/lookalike-finder-skill](https://buzzlead.io/resources/free-tools/lookalike-finder-skill)
- Source: [github.com/Buzzlead-dev-org/lookalike-finder](https://github.com/Buzzlead-dev-org/lookalike-finder)
