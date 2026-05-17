#!/usr/bin/env node
import "dotenv/config";
import { writeFileSync, existsSync } from "node:fs";
import { Command } from "commander";
import { runLookalike } from "../src/index";
import { buildCsv } from "../src/utils";
import type { ProgressStep } from "../src/index";

const program = new Command();

program
  .name("lookalike")
  .description(
    "Drop one of your best client's domains. Get N lookalike companies with verified contacts\n" +
      "and personalized 2-email sequences as a CSV.\n" +
      "By BuzzLead — https://buzzlead.io"
  )
  .version("0.1.0")
  .requiredOption(
    "-s, --seed <domain>",
    "Domain of one of your best clients (the lookalike seed)"
  )
  .requiredOption(
    "-m, --my-site <url>",
    "Your own company's URL — used as sender context in email generation"
  )
  .requiredOption(
    "-t, --target-title <title>",
    "Target decision-maker title at lookalike companies (e.g. \"VP Sales\")"
  )
  .option(
    "-c, --count <n>",
    "How many lookalike companies to find (5-100)",
    (v) => parseInt(v, 10),
    25
  )
  .option(
    "-e, --employee-range <range>",
    'DiscoLike employee filter as "min,max". Default biases to mid-market for AI Ark coverage. Pass "" to disable.',
    "50,5000"
  )
  .option(
    "-i, --icp-text <text>",
    "Manual ICP statement for DiscoLike. Default: auto-extracted from seed site."
  )
  .option("-o, --out <path>", "Output CSV path", (v) => v, "./prospects.csv")
  .option("--silent", "Suppress progress output")
  .option("--json", "Print full result as JSON to stdout instead of writing a CSV")
  .parse();

const opts = program.opts() as {
  seed: string;
  mySite: string;
  targetTitle: string;
  count: number;
  employeeRange: string;
  icpText?: string;
  out: string;
  silent?: boolean;
  json?: boolean;
};

function checkEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.ANTHROPIC_API_KEY) missing.push("ANTHROPIC_API_KEY");
  if (!process.env.DISCOLIKE_API_KEY) missing.push("DISCOLIKE_API_KEY");
  if (!process.env.AIARK_API_KEY) missing.push("AIARK_API_KEY");
  return missing;
}

const COLOR = {
  dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
  bold: (s: string) => `\x1b[1m${s}\x1b[0m`,
  orange: (s: string) => `\x1b[38;5;208m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
};

function log(...args: unknown[]) {
  if (!opts.silent) console.error(...args);
}

function printHeader() {
  log("");
  log(COLOR.bold("Lookalike Finder") + COLOR.dim(" · BuzzLead"));
  log(COLOR.dim("─".repeat(48)));
}

function onProgress(step: ProgressStep) {
  if (opts.silent) return;
  const t = new Date().toISOString().slice(11, 19);
  switch (step.kind) {
    case "my-site":
      if (step.status === "start") log(COLOR.dim(t), "  Reading your site…");
      else if (step.data)
        log(
          COLOR.green("  ✓"),
          "Identified",
          COLOR.bold(step.data.name),
          COLOR.dim(`(${step.data.valueProposition?.slice(0, 60) ?? ""}…)`)
        );
      break;
    case "lookalikes":
      if (step.status === "start") log(COLOR.dim(t), "  Finding lookalike companies via DiscoLike…");
      else if (step.data)
        log(
          COLOR.green("  ✓"),
          "Found",
          COLOR.bold(String(step.data.length)),
          "lookalike companies"
        );
      break;
    case "expand-titles":
      if (step.status === "start") log(COLOR.dim(t), "  Expanding target title…");
      else if (step.data)
        log(
          COLOR.green("  ✓"),
          "Title variants:",
          COLOR.dim(step.data.join(" · "))
        );
      break;
    case "prospect": {
      const n = `[${step.index + 1}/${step.total}]`;
      if (step.status === "start") {
        log(COLOR.dim(t), COLOR.dim(n), `  Processing ${step.lookalikeDomain}…`);
      } else if (step.status === "done" && step.result) {
        log(
          COLOR.green("  ✓"),
          COLOR.dim(n),
          COLOR.bold(`${step.result.prospect.firstName} ${step.result.prospect.lastName}`),
          COLOR.dim(`· ${step.result.prospect.jobTitle} @ ${step.result.prospect.company}`)
        );
      } else if (step.status === "skipped") {
        log(
          COLOR.yellow("  ⊘"),
          COLOR.dim(n),
          `Skipped ${step.lookalikeDomain}`,
          COLOR.dim(`(${step.result?.skipReason ?? "unknown"})`)
        );
      }
      break;
    }
  }
}

async function main() {
  const missing = checkEnv();
  if (missing.length) {
    console.error(COLOR.red("Missing required env vars:"), missing.join(", "));
    console.error(COLOR.dim("Copy .env.example to .env and fill in your keys."));
    process.exit(1);
  }

  printHeader();
  log(COLOR.dim("  Seed:        "), opts.seed);
  log(COLOR.dim("  My site:     "), opts.mySite);
  log(COLOR.dim("  Title:       "), opts.targetTitle);
  log(COLOR.dim("  Count:       "), opts.count);
  log(COLOR.dim("  Heads-up: ") + COLOR.dim(`~${Math.ceil(opts.count * 25)}s, ~$${(opts.count * 0.05).toFixed(2)}+ in API costs`));
  log("");

  const started = Date.now();

  try {
    const result = await runLookalike({
      seedDomain: opts.seed,
      mySiteUrl: opts.mySite,
      targetTitle: opts.targetTitle,
      count: opts.count,
      employeeRange: opts.employeeRange,
      icpText: opts.icpText,
      onProgress,
    });

    const elapsed = ((Date.now() - started) / 1000).toFixed(1);
    const matched = result.results.filter((r) => !r.skipped).length;
    const skipped = result.results.length - matched;

    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    const csv = buildCsv(result.results);
    if (existsSync(opts.out)) log(COLOR.dim("  (overwriting existing file)"));
    writeFileSync(opts.out, csv, "utf-8");
    log("");
    log(
      COLOR.green("Done in"),
      COLOR.bold(`${elapsed}s`),
      COLOR.dim("·"),
      `${matched} matched, ${skipped} skipped`,
      COLOR.dim("·"),
      "written to",
      COLOR.bold(opts.out)
    );
    log("");
    log(
      COLOR.dim("Want this run at scale? →"),
      COLOR.orange("https://buzzlead.io")
    );
    log("");
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("");
    console.error(COLOR.red("✗ Failed:"), msg);
    process.exit(1);
  }
}

void main();
