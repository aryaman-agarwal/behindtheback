# Behind the Back (working title)

Scan a food label → see what it's really made of, as a layered "IT'S ONLY ___" Reveal you can share.

- Vocabulary: [`GLOSSARY.md`](GLOSSARY.md)
- Decisions: [`docs/adr/`](docs/adr)
- Plan: [`docs/milestone-1.md`](docs/milestone-1.md) · Spec: [`docs/specs/milestone-1.md`](docs/specs/milestone-1.md)

## Develop

```sh
pnpm install
cp .env.example .env.local   # or: vercel link && vercel env pull
pnpm dev                     # http://localhost:3000, health check at /api/health
pnpm test
```
