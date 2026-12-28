#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { init } from "./init.mjs";
import { Command } from "commander";
import metadata from "../package.json" with { type: "json" };

const groups = [
  {
    name: "app", description: "Build and inspect signed applications", script: "pack-app.mjs",
    operations: [
      ["keygen", "Create a publisher signing key", ["private.pem"]],
      ["build", "Build and sign a package", ["app-directory", "private.pem", "app.snapp"]],
      ["inspect", "Verify a package and show its metadata", ["app.snapp"]],
      ["format", "Format a manifest", ["snapp.json"]],
    ],
  },
  {
    name: "release", description: "Prepare and upload catalog releases", script: "publish-app.mjs",
    operations: [
      ["prepare", "Prepare a signed listing", ["app.snapp", "publisher.pem", "listing.json", "output-directory"]],
      ["publish", "Prepare a listing and upload to an existing GitHub Release", ["app.snapp", "publisher.pem", "listing.json", "output-directory"]],
    ],
  },
  {
    name: "invite", description: "Manage encrypted distribution and invitations", script: "invite-app.mjs",
    operations: [
      ["init", "Create private invitation state", ["state.snapp-invites.json", "app.snapp"]],
      ["issue", "Issue an invitation", ["state.snapp-invites.json", "label"]],
      ["export", "Export an invitation file", ["state.snapp-invites.json", "label", "recipient.snapp-invite"]],
      ["revoke", "Revoke an invitation for future encryption", ["state.snapp-invites.json", "label"]],
      ["encrypt", "Encrypt a signed release", ["state.snapp-invites.json", "app.snapp", "publisher.pem", "new-output-directory"]],
      ["encrypt-listing", "Encrypt a signed release and its listing", ["state.snapp-invites.json", "app.snapp", "publisher.pem", "new-output-directory", "listing.json"]],
      ["decrypt", "Decrypt a release to a signed package", ["recipient.snapp-invite", "access.json", "output.snapp"]],
      ["upload", "Upload encrypted files to an existing GitHub Release", ["access.json", "owner/repo", "existing-tag"]],
    ],
  },
  {
    name: "catalog", description: "Sign catalog entries and withdrawal requests", script: "catalog.mjs",
    operations: [
      ["attest", "Sign an entry and print its catalog record", ["entry.json", "publisher.pem"]],
      ["format", "Format a signed catalog record", ["record.json"]],
      ["remove", "Sign a withdrawal for the currently published record", ["base-ref", "entry-path", "publisher.pem"]],
    ],
  },
];

function run(script, command, args) {
  const file = fileURLToPath(new URL(script, import.meta.url));
  const { status, signal, error } = spawnSync(process.execPath, [file, command, ...args], { stdio: "inherit" });
  if (error) throw error;
  if (signal) throw new Error(`Command interrupted by ${signal}.`);
  process.exitCode = status;
}

const program = new Command()
  .name("snapp")
  .description("Build, publish and distribute Snap Core apps")
  .version(metadata.version)
  .showHelpAfterError();

program.command("init")
  .description("Create a starter or add Snap files to an existing project")
  .argument("[directory]", "New directory or existing project root", ".")
  .option("--existing", "Add snap/ to an existing project without editing source files")
  .option("--id <id>", "Stable app ID, e.g. publisher-timer")
  .option("--dry-run", "List files without writing")
  .action(init);

program.command("doctor")
  .description("Validate an app output directory before signing")
  .argument("[directory]", "Directory containing snapp.json", ".")
  .option("--json", "Write a machine-readable result to stdout")
  .action((directory, options) => run("pack-app.mjs", "doctor", [directory, ...(options.json ? ["--json"] : [])]));

const menu = [];
for (const { name, description, script, operations } of groups) {
  const group = program.command(name).description(description);
  for (const [command, summary, parameters] of operations) {
    const subcommand = group.command(command).description(summary);
    for (const parameter of parameters) subcommand.argument(`<${parameter}>`);
    const format = command === "format";
    if (format) subcommand.option("--check", "Check formatting without writing to the file");
    subcommand.action((...args) => {
      const inputs = args.slice(0, parameters.length);
      if (format && args[parameters.length].check) inputs.push("--check");
      run(script, command, inputs);
    });
    menu.push({ name, script, command, summary, parameters });
  }
}

async function promptForCommand() {
  console.log("Snap Core author tools\n");
  menu.forEach(({ name, command, summary }, index) => console.log(`  ${index + 1}. ${name} ${command} — ${summary}`));
  const input = createInterface({ input: process.stdin, output: process.stdout });
  const cancellation = new AbortController();
  input.on("SIGINT", () => cancellation.abort());
  input.on("close", () => cancellation.abort());
  const ask = (question) => input.question(question, { signal: cancellation.signal });

  try {
    const choice = (await ask("\nChoose a command (Enter to cancel): ")).trim();
    if (!choice) return;
    const operation = /^\d+$/.test(choice) ? menu[Number(choice) - 1] : undefined;
    if (!operation) throw new Error("Choose a command by number.");
    const args = [];
    for (const parameter of operation.parameters) {
      const value = await ask(`${parameter} (Enter to cancel): `);
      if (!value.trim()) return;
      args.push(value);
    }
    return { ...operation, args };
  } catch (error) {
    if (!cancellation.signal.aborted) throw error;
  } finally {
    input.close();
  }
}

try {
  if (process.argv.length > 2) {
    await program.parseAsync();
  } else if (process.stdin.isTTY && process.stdout.isTTY) {
    const operation = await promptForCommand();
    if (operation) run(operation.script, operation.command, operation.args);
  } else {
    program.outputHelp();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
