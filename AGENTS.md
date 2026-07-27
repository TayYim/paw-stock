# Global Agent Instructions

## Sandbox Escalation

If a command, tool call, or file operation is blocked by the sandbox, and the direct execution is still the best and correct way to accomplish the user's request, do not look for indirect alternatives or workarounds to bypass the sandbox.

Ask the user for permission to run the direct action with the required elevated sandbox permissions, then proceed only if permission is granted. If permission is denied or unavailable, stop and explain the blocker instead of substituting a different execution path.

## Preferred Tooling And Fallbacks

Do not silently downgrade from the best or explicitly preferred solution to a weaker fallback because a required tool, dependency, permission, credential, or install step is missing. If the preferred approach is better but currently blocked, stop and explain the blocker, recommend the concrete setup or permission needed, and ask the user whether to proceed with that setup or choose a fallback.

Use alternatives only after the user approves the fallback, the preferred approach is genuinely unavailable, or the user has already stated that a fallback is acceptable. When a project or skill names a preferred tool such as Defuddle CLI for webpage extraction, treat installing or enabling that tool as the first recommendation rather than bypassing it.

## Development Workflow

Use test-driven development for feature work and bug fixes:

- Write or update a failing test that captures the desired behavior or regression before changing implementation code.
- Make the smallest implementation change that satisfies the test.
- Refactor only after the test is passing, keeping behavior covered.

Use subagents when they fit the work:

- Prefer subagents for coding, reviewing, and relatively independent tasks that can be executed or checked in parallel.
- Keep subagent tasks scoped and evidence-based so their outputs can be verified independently.

## Testing Expectations

After major changes, run end-to-end verification before claiming the work is complete.

Major changes must have both:

- An independent end-to-end test that exercises the affected user workflow.
- A separate regression test that pins the changed behavior and can fail independently from the end-to-end test.

Do not rely only on manual checks for major changes. Report the exact test commands run and any tests that were not run.

## Locale And Timezone

Assume the client and end users live in Shanghai.

- User-facing application interface text should be Simplified Chinese.
- User-facing date and time behavior should use the `Asia/Shanghai` timezone.
- Do not infer user-facing locale or timezone from the local development server, host machine, container, CI runner, or database server timezone.
- When tests involve dates, times, schedules, reminders, or reports, include coverage that verifies `Asia/Shanghai` behavior.

## Agent skills

### Issue tracker

Issues are tracked as GitHub issues in TayYim/paw-stock via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-label vocabulary (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
