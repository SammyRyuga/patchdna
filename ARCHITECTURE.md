# PatchDNA architecture

## From symptom to evidence

1. FastAPI validates the incident with Pydantic and limits request bodies to 96 KB. SQLite stores the submitted metadata and redacted log.
2. The parser looks for exhaustion, checked-out connections after drain and release-path evidence. It tags the synthetic mechanism as cleanup leak or burst load. Ambiguous custom input remains unknown.
3. The Hindsight adapter queries the scoped bank before Groq reasoning. It groups provider facts by their original document IDs and carries through verified metadata and text. Applicability follows the release behavior, with an explicit uncertain state. Service name, environment, and exact evidence remain visible to Groq and the operator.
4. Groq returns structured JSON for a cause hypothesis, a repair ID, rationale, confidence, uncertainty, and supporting or cautionary document IDs. PatchDNA filters structured citations against recalled records and their applicability.
5. A human triggers workbench verification. The comparison harness triggers at most one verifier call per branch. Only a known fixture and allowlisted repair can reach the deterministic simulator.
6. The recorder stores the observed result locally, then synchronously retains it through Hindsight with a stable attempt ID. A provider error leaves the local record and retry status intact.

## What an experience records

The retained document contains a short factual summary and a versioned JSON experience. It includes the incident and attempt IDs, service, environment, timestamps, parsed symptom, fixture mechanism, proposed hypothesis, uncertainty, repair, test ID, trace, pass/fail, and linked evidence. A passing test populates the confirmed-fix field for that fixture. Metadata carries the stable source identifiers and observed verdict for browse and recall. Hindsight fact text and reflection remain provider-generated outputs.

The pool checks three invariants before marking a repair verified. Every request must be served, no requests may be rejected, and no connections may remain checked out after the drain. The size-change, cleanup, and queueing interventions affect different mechanisms. Verification stays in Python and executes no external commands.

## Comparison and persistence

The branches share one incident and the same prompt, model and completion settings. The experimental input is the recalled history. Comparisons draw from checkout-tagged documents and skip retention so repeated runs leave the evidence bank intact. The UI reports the actual proposal and verifier result for both branches.

SQLite stores incidents, runs, attempts and comparison snapshots. The unique run/repair pair gives retries a stable document ID. Demo and workspace banks are separate. A deployment using a free Render service may lose SQLite links to older incidents after a restart while Cloud documents remain browseable.

## Production routing

The multi-stage Docker image builds the Vite bundle and runs FastAPI under Uvicorn as a non-root user. FastAPI serves the API at `/api`, the bundle at `/`, and the same React entry point on browser refresh of nested application routes. Missing API endpoints and absent assets return HTTP 404. Render probes `/api/health` on the one free service. Provider credentials are server-side runtime environment variables.
