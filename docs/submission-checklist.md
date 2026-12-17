# Submission checklist

| Requirement | Status |
| --- | --- |
| Functional local application | Implemented. See the QA report for checks and provider status. |
| Public GitHub repository | [Public repository](https://github.com/SammyRyuga/patchdna) verified on `main`. |
| Hindsight integration and explanation | Official SDK implementation and technical brief are present. Credentialed Cloud retention and fresh-session recall are pending. |
| Band AI Desktop | Band 0.6.3 was installed and its bundled CLI and daemon were checked. A Band account and an attached Codex session are needed to use it in development. |
| Live demo to judges | The demo path and script are ready. Rehearse after the live smoke passes. |
| Hosted demo | [Vercel production deployment](https://patchdna.vercel.app/) deployed and marked READY. Vercel runtime logs recorded HTTP 200 for health, system status and dashboard. Independent anonymous-browser access and real Hindsight/Groq integration still require verification. Render free deployment was blocked by workspace billing setup. The Vercel demo uses ephemeral SQLite. |
| Team demo video | Script and thumbnail brief drafted. Each team records one 1080p or higher screen recording, 2–5 minutes, and supplies a public YouTube URL. |
| Per-member articles | One project article drafted. Each team member should adapt an article in English, add an actual screenshot and publish a public URL. |
| Per-member social posts | One short LinkedIn draft supplied. Add the verified project GitHub URL, tag Code.in, add the published article and Hindsight repository links in comments, and collect each public post URL. |
| Article distribution | Tag Code.in where supported and submit a Reddit link post to an eligible community as directed by the content guide. |
| Final submission | The team submits its verified links and demo evidence through the official form. |

[Official problem statement](https://docs.google.com/document/d/1A4ezag02em823ZzYF34DiUVHUNLWI5ztm70QvWidWoQ/edit) · [Official content guide](https://docs.google.com/document/d/1Spy4cclvZtWFI_ynXLcSDGBSVqb_Zjp2M1ffXqWeOXU/edit) · [Deployment guide](deployment.md) · [QA report](qa-report.md)

## Ready-to-paste submission

- **Project** PatchDNA
- **Tagline** The AI That Remembers the Fixes That Failed
- **Category** AI Agents / DevOps / Developer Tools

PatchDNA helps incident responders recover what their team already tried. When a repair passes or fails a controlled verification, the app can retain the outcome in Hindsight. A later investigation can recall that evidence, show which prior outcomes informed its recommendation, and run a reproducible synthetic verification. Its three demo scenarios show a failed capacity increase, a successful connection cleanup, and a similar-looking incident where the earlier repair does not apply.

Repository: [github.com/SammyRyuga/patchdna](https://github.com/SammyRyuga/patchdna). Vercel production domain: [patchdna.vercel.app](https://patchdna.vercel.app/). Verify unauthenticated access before submitting it as the public demo URL. Record the team video after the credentialed Hindsight and Groq flow passes, then attach the video and per-member content links.
