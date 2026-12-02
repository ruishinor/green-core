// Read-only route selection; never executes a skill or grants permissions.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const routes = {
  "grill-me": "grill-mission",
  "grill-with-docs": "grill-mission",
  "code-review": "review-checklist",
  "test-write": "create-test",
};
const skills = new Set([
  "grill-mission", "setup-green-core", "review-checklist", "code-walk",
  "create-test", "domain-modeling", "diagnose-bug", "implement-feature",
  "resume-project", "qualify-source", "verify-ui", "investigate",
]);
export function route(command, level, declaration = "") {
  const name = command.replace(/^\//, "");
  const task = routes[name] ?? name;
  if (!skills.has(task)) throw new Error("Unknown skill");
  if (!/^[0-4]$/.test(level)) throw new Error("Invalid level");
  if (!/^(?:[0-4](?:,[0-4])*)?$/.test(declaration)) {
    throw new Error("Invalid context declaration");
  }
  const acknowledged = new Set(declaration ? declaration.split(",") : []);
  for (let i = 0; i < Number(level); i++) {
    if (!acknowledged.has(String(i))) throw new Error("Acknowledge earlier layers first");
  }
  return { task, level, acknowledged: [...acknowledged] };
}
function plan(task) {
  return JSON.parse(execFileSync("python3", [
    fileURLToPath(new URL("./context.py", import.meta.url)), task,
  ], { encoding: "utf8", timeout: 15000 }));
}
function main(args) {
  const [command, second, third = ""] = args;
  if (args.length > 3 || !command || !second) throw new Error("Supply command and level or task");
  if (command === "/context-check") {
    const selection = route(second, "0", third);
    const p = plan(selection.task);
    return { task: selection.task, declaredLayers: selection.acknowledged,
      localHead: p.local_head, availableLayers: Object.keys(p.levels),
      limitation: "Self-declared; not observed model context or host enforcement." };
  }
  const selection = route(command, second, third);
  const p = plan(selection.task);
  return { ...selection, paths: p.levels[selection.level], localHead: p.local_head,
    limitation: "Only this route is gated; inspect live refs independently." };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { console.log(JSON.stringify(main(process.argv.slice(2)), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
