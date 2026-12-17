# QA report

| Check | Result |
| --- | --- |
| Backend pytest | **15 passed, 1 skipped.** The skipped test requires configured live Hindsight Cloud and Groq credentials. The test run emitted dependency deprecation warnings from Starlette and the Hindsight SDK. |
| Frontend | **Type check, ESLint and Vite production build passed.** The activity chart loads in a separate chunk. |
| Browser end-to-end | **Passed** in Edge at 1440 px desktop and 390 px mobile widths. Tested loading the dashboard, creating Checkout, recording both repairs, reloading saved evidence, navigating all four screens, rendering the verification chart, and showing provider error states. |
| Controlled-provider browser flow | **Passed.** A fresh browser session showed both checkout memories, the failed-fix caution citation, the successful-fix citation, the traffic counterexample, the comparison tie, and Hindsight recall and reflection views. These checks used controlled HTTP providers. |
| CLI | Ran against a started FastAPI API and received explicit missing-credential states. |
| Startup, validation, and local durability | Health endpoint succeeded. Oversized and invalid inputs were rejected. Verified attempt retries reused the local attempt ID. A restarted application reloaded its SQLite records. |
| Production Docker | **Passed.** Built the Linux image and started it with a non-default `PORT`. Verified the non-root process, writable SQLite directory, and absence of a bundled dotenv file. |
| Container browser smoke | **Passed.** Verified same-origin API calls, refreshed deep links, JS, CSS, favicon, mobile navigation, both Checkout repair results, and the comparison’s missing-provider states. Unknown API routes returned JSON 404. |
| Render Blueprint | Passed Render’s public JSON Schema. The local Render CLI requested its own authentication to run account-specific validation. |
| Content guide | The article is within 800–1,500 words and the LinkedIn draft is under 800 characters. Both omit event references. |

## Observed simulation results

| Scenario | Repair | Served | Rejected | Connections left checked out |
| --- | --- | ---: | ---: | ---: |
| Checkout leak | Increase pool capacity | 8 | 16 | 8 |
| Checkout leak | Restore connection cleanup | 24 | 0 | 0 |
| Billing leak | Restore connection cleanup | 30 | 0 | 0 |
| Reporting spike | Restore connection cleanup | 7 | 5 | 0 |
| Reporting spike | Bound request concurrency | 12 | 0 | 0 |

The official Hindsight SDK sent bank creation, synchronous retain, document listing, recall, and reflect requests to a controlled local HTTP server. That test retained two checkout documents. A new FastAPI app using a different SQLite database received both document IDs in the billing investigation. A controlled Groq response cited the passing document as support and the failed document as a caution. The reporting run marked the checkout context as different. The controlled baseline and memory runs both proposed cleanup and passed.

## External verification pending

- **Hindsight Cloud and Groq**. Neither API key was configured during QA. Run `RUN_DEMO_SMOKE=true` in the process environment to verify Cloud retention, recall with a new SDK client, and real model citation in a new application. The test prints document IDs and keeps the isolated bank.
- **GitHub and Render**. The public [GitHub repository](https://github.com/SammyRyuga/patchdna) contains the verified release on `main`. The Render deployment and public smoke test remain pending.
- **Band**. Windows installer signature was valid and Band 0.6.3 installed. Preflight confirmed the daemon. The account check reported no configured Band account.
- **Submission**. Recording, public posts, per-member links and final submission remain pending.

[Dashboard screenshot](screenshots/dashboard.png) · [Workbench screenshot](screenshots/workbench.png) · [Submission checklist](submission-checklist.md)
