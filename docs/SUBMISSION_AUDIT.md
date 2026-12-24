# ChangeLens final submission audit

24 December 2026 · Frigga Cloud Private Limited · Software Developer Intern

**Ready for assessment submission.** The repository includes the functional MERN app, README, nine deployed screenshots, and all five author-confirmed Code0 activities. The Code0 log separates the author’s Phase 6A verification from Code0’s review runs and later Codex work. [Assessment checklist](ASSESSMENT_CHECKLIST.md) · [Code0 evidence](CODE0_USAGE.md)

| Surface | Verified URL |
| --- | --- |
| Public GitHub repository | [Mani2815/ChangeLens](https://github.com/Mani2815/ChangeLens) |
| Landing page | [ChangeLens on Vercel](https://change-lens-nine.vercel.app/) |
| Credential-free workspace | [Live projects](https://change-lens-nine.vercel.app/projects) |
| API and MongoDB status | [Railway API health](https://changelens-production-00ecb394.up.railway.app/api/health) |

## Release evidence

- **Local QA** — 63 backend and 19 frontend tests passed from a clean source archive. Lint, format checks, and the production build passed. The built JavaScript and CSS matched the deployed frontend assets. [Command results](TESTING_REPORT.md#deployed-release-verification)
- **Hosted smoke** — The landing page loaded, the workspace opened without credentials, and the API reported healthy MongoDB connectivity. TalentHub and ShopFlow loaded. In a temporary fictional request, impact analysis generated five checks, a validation result persisted on reload, and approval stayed blocked with incomplete checks. The temporary request was removed. Successful approval and the locked state were verified locally.
- **Presentation** — The README describes the orange, white, and black UI, architecture, setup, workflows, and limits. All nine screenshots were captured from the deployed app with fictional records. [Screenshot gallery](screenshots/README.md)
- **Repository hygiene** — Scanned tracked source and reachable Git history for credential-like strings and confirmed findings were historical test fixtures. Local environment files, dependencies, and generated builds remain excluded. The final update affects documentation and screenshot assets.

## Limits and submission scope

The public demo shares writable fictional records among visitors. It has no individual reviewer identities or permission roles. ChangeLens depends on a manually maintained graph and human-recorded outcomes. Once approved, a request displays a locked audit snapshot. A hosted CI run and direct verification of cloud database settings were outside this audit.

The recruitment email accepts screenshots or a short demo, and the live URL and screenshots are available. The 72-hour window is measured from the original recruitment email. [Deployment details](DEPLOYMENT.md)
