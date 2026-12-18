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

## Release verification on the redesigned build

- A clean Chrome session opened the public landing page, overview, guided workbench, Memory explorer, and comparison. The interactive replay advanced, and the landing page fit 390, 768, and 1440 px viewports. No uncaught browser exceptions were observed. The public API reported that both hosted providers needed setup during this check.
- A fresh local install passed all 15 non-live backend tests, TypeScript, ESLint, and the production frontend build. Chrome exercised Checkout verification, Billing citations, and a comparison tie against controlled providers.
- The credentialed smoke passed against Hindsight Cloud and Groq. Billing recalled both exact Checkout document IDs in a fresh FastAPI application with a new SQLite database. Groq cited the passing cleanup and the failed capacity increase.
- A separate credentialed Chrome walkthrough retained both Checkout outcomes and recalled both in Billing. Groq cited the cleanup record in that investigation. Both comparison branches proposed cleanup. Chrome reported no uncaught exceptions.

| Live smoke evidence | Value |
| --- | --- |
| Isolated Hindsight bank | `patchdna-smoke-e095b04402-demo` |
| Checkout capacity increase · failed | `e5864e6e-54d6-4c3a-a03a-644688a511f1` |
| Checkout connection cleanup · passed | `2e060ed9-126e-4d89-9f3d-fa982b7c605a` |
| Billing recall | Both Checkout IDs returned |
| Groq diagnosis | Both Checkout IDs cited |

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

- **Vercel provider setup**. The [public demo](https://patchdna.vercel.app/) opens anonymously. Its provider configuration is separate from the local test. Render is an optional deployment target.
- **Band**. Windows installer signature was valid and Band 0.6.3 installed. Preflight confirmed the daemon. The account check reported no configured Band account.
- **Submission**. Recording, public posts, per-member links and final submission remain pending.

[Dashboard screenshot](screenshots/dashboard.png) · [Workbench screenshot](screenshots/workbench.png) · [Submission checklist](submission-checklist.md)
