# Skill and playbook discovery

## Entry points

- Compatible repository coding hosts: open the Green Core checkout, check
  which instruction files the host recognizes, and confirm it read
  [AGENTS.md](../../AGENTS.md). The GitHub Copilot bridge points there.
- Connector-only chats: retrieve AGENTS.md, the
  [skill index](../README.md) and current checkpoint using repository
  tools. Read the selected skill and applicable playbooks. Repository
  files are not automatically loaded merely because a connector exists.
- Other hosts: use an explicit startup instruction to read the same entry
  points. Do not install a second copy of the skills; qualify a host
  adapter if automatic discovery is needed.

## Local route

Optional helper only: read the relevant files directly if possible. To use the local router, run from a checkout with Python 3.10 or later and Node.js.

```bash
node agents/context.mjs /resume-project 0
node agents/context.mjs /resume-project 1 0
node agents/context.mjs /resume-project 2 0,1
node agents/context.mjs /context-check resume-project 0,1,2
```

Read the returned paths, acknowledge only layers actually read, then
inspect relevant code, tests and live repository state. The numbers are
self-declared; no evidence of reading or model compliance is inferred.
The Python planner works without Node. Neither CLI registers a slash
command in ChatGPT, Copilot or another host. Slash names are optional
shortcuts for the local router; ordinary task requests are sufficient
when the agent follows the entry instructions.

## Verification and boundaries

The current CI exercises metadata, paths and local routing. It does not
prove that a fresh agent retrieved and followed the correct instructions.
Use GC-Q01 and GC-Q02 in the
[qualification register](../../docs/08-assurance/qualification-register.md)
for that exercise. Graph memory is an isolated synthetic query experiment,
not automatically retrieved knowledge and not an agent session store.
No autonomous host or live data access is authorized by these instructions.
