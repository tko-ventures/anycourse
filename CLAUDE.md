@AGENTS.md

## Claude Code specifics

- Skills in `.claude/skills/` cover each stage: `/plan-course` (plans one subject),
  `/write-lesson`, `/review-lesson`, `/ground-truth`, `/ship-course` (the whole site).
- Subagents in `.claude/agents/`: `lesson-writer` and `lesson-reviewer`. Give each one
  lesson, as `<subject>/<id>`. Run at most 2–3 at once, and never ask a writer to review
  its own lesson.
