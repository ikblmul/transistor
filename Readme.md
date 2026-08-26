# @conf09/transistor

TypeScript Clean Architecture boilerplate + CLI. Scaffold projects, generate resources, consult AI agents, and seed data — all from the terminal.

## Install

```bash
npm install -g @conf09/transistor@0.0.6
```

## Commands

### Project Setup

```bash
transistor setup init <projectName>   # scaffold a new project from this boilerplate
```

### Code Generation

```bash
transistor generate resource <name>   # scaffold all 8 architecture layers for a resource
transistor generate data              # generate seed data via AI agent (surprise or manual)
transistor generate data --only user role   # limit to specific domains
```

### AI Sessions

```bash
transistor vibe       # AI-assisted coding session (reads transistor.yml for agent)
transistor consult    # consult AI on what to build, then spawn one worker agent per resource
```

### Dev Server & Build

```bash
transistor dev        # start dev server (ts-node + nodemon)
transistor build      # compile TypeScript → dist/
transistor start      # run compiled dist/index.js
```

### Database

```bash
transistor migrate                        # run pending TypeORM migrations
transistor migrate fresh                  # drop schema + re-run all migrations
transistor migrate create <MigrationName> # scaffold a new migration file
transistor seed                           # seed admin user, roles, and permissions
```

## AI Agent Configuration

Set the agent in `transistor.yml`:

```yaml
ai-agent:
  provider: claude   # claude | codex | opencode
```

Supported agents: `claude` (`@anthropic-ai/claude-code`), `codex` (`@openai/codex`), `opencode` (`opencode`).

## Architecture

```
infrastructure → domain → data-sources
(HTTP/Express)  (logic)   (TypeORM/PostgreSQL)
```

See `CLAUDE.md` in any scaffolded project for the full layer guide.

## License

ISC
