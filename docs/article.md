# How I record failed database repairs with Hindsight

Doubling the connection pool let eight checkout requests through. Sixteen still failed, and all eight connections were checked out when traffic stopped. The failed fix became the most valuable thing the incident left behind.

I built PatchDNA around a question I kept coming back to while designing an incident assistant: when a similar incident comes in next week, can the assistant explain what somebody already tried and why it failed? That question changes the unit of memory. A conversational summary is useful for continuity, but a repair attempt needs enough detail to survive without its original chat: the symptom, the relevant operating conditions, the action, the test, and the observed result.

In PatchDNA, SQLite stores the investigation and verification trace. Hindsight stores an experience that another investigation can retrieve through a newly initialized client. Groq receives the recalled evidence and proposes a next action. A small, deterministic verifier tests supported responses. Each layer has its own answer to the question, “How do we know?”

## The pool size tells me how long I can be wrong

The checkout fixture sends 24 requests to a pool with four connections. Each request exercises an error path. That error path loses its connection when cleanup is disabled. Increasing capacity doubles the number of requests the service can handle before the pool is full. Arrivals keep coming, and missing releases eventually fill the bigger pool.

The check at the end of the simulation is short:

```python
passed = rejected == 0 and leaked == 0 and processed == sum(fixture.arrivals)
```

This is more demanding than confirming that the next request succeeds. A legitimate recovery must serve the whole workload and give the connections back. With the capacity increase, the test ends at eight served, sixteen rejected, and eight still checked out. Restoring cleanup serves all 24 and leaves the pool empty. Those are deterministic test results from the synthetic fixture. In production, I would expect to verify the equivalent condition against telemetry or an isolated staging replay.

The verifier takes a bounded repair ID. The model can suggest increasing the pool, fixing cleanup, bounding concurrency, or collecting more evidence. The application owns the simulation and its pass criteria. It can record a real failed experiment even when the agent gives no diagnosis.

## A durable record of what happened

I use the official Hindsight Python SDK. After verification, PatchDNA saves the attempt in SQLite, then calls Hindsight with a stable document ID:

```python
accepted = client.retain(
    bank_id=bank, document_id=experience.id, content=original,
    context="PatchDNA synthetic incident repair verification",
    timestamp=datetime.fromisoformat(experience.recorded_at),
    metadata=metadata, tags=["patchdna-verified", scenario], retain_async=False,
)
```

The retained text starts with a plain-language description to help fact extraction and includes the versioned experience record. The record contains the original incident ID, mechanism, repair ID, confidence and uncertainty, test identifier and trace. Metadata makes the central claims easy to inspect. The model’s explanation lives in a hypothesis field. Verification populates the confirmed-fix field only on a pass.

That last detail matters when the memory returns later. A suggestion that appeared in an incident transcript might have been ignored, abandoned, rolled back, or proven wrong. Those are different observations. Storing a failure with its preconditions gives the next investigator something they can use. The same record can also expire in practical relevance when the deployment context changes.

There are now two failure cases to handle: the repair can fail, and retaining its result can fail. The UI surfaces each state. If Hindsight times out, the local trace remains available and the operator can retry retention against the same document ID. The system only reports retention after Hindsight acknowledges the synchronous write. An isolated live smoke test separately checks that a subsequent recall actually returns the document.

The interfaces are documented in the [Hindsight Python SDK guide](https://docs.hindsight.ai/cloud/python-sdk/). The [Hindsight repository](https://github.com/vectorize-io/hindsight) and [Vectorize’s agent memory overview](https://vectorize.io/what-is-agent-memory) cover related approaches.

## Similar symptoms can hide different mechanisms

The billing fixture fails on the same kind of release path. Its logs report checked-out connections after traffic has drained, which makes the checkout record relevant. PatchDNA asks Hindsight for comparable pool incidents and repair outcomes. It receives indexed facts and groups them by their source document IDs. It then evaluates contextual fit for each record:

```python
fit, reason = applicability(
    evidence, record["metadata"].get("fingerprint", "unknown"),
    incident.environment, record["metadata"].get("environment", ""),
)
histories.append({**record, "applicability": fit, "relevance": reason})
```

The agent can cite the failed capacity intervention as a caution and the successful cleanup as support. The UI identifies a document as cited or uncited and links to the source incident and test evidence. These citations tell me which evidence the model explicitly used in its output. I can read the cited material and decide whether the explanation holds up.

The reporting fixture is a counterexample. It has the same surface alert, but it returns every connection after a burst. Applying the cleanup repair still leaves five rejected requests. Bounding concurrency and queueing excess work serves all 12 and returns the pool to zero. The engineer can see why the old checkout experience is a poor match by inspecting the observed drain behavior in both records.

This is the part of memory retrieval I care most about. A search result tells me that two pieces of text are related. A repair decision needs evidence that the current system still meets the conditions under which the historical result held.

## What the comparison can actually show

Before / after sends the same incident, model configuration, prompt, and verification rules through two branches. The Hindsight branch can see recalled checkout records. Each branch can make one executable proposal. The harness records both outputs and leaves the evidence bank alone, so rerunning the comparison leaves the same historical input available.

In the controlled integration test, both branches proposed cleanup and passed verification. In a separate live run, Hindsight Cloud retained the failed capacity increase and the successful cleanup. A fresh application with an empty SQLite database recalled both for Billing, and Groq cited both document IDs. That confirms the evidence can travel from one investigation to the next. Whether the history changes a recommendation depends on what the model already finds in the current incident.

The most reusable lesson for me is to record the outcome that the next decision actually needs. Save what was tried. Save the observable condition that made it succeed or fail. Carry the ID through retrieval and display it beside the decision. Once those pieces exist, a later incident can build on that experiment.

![PatchDNA workbench showing the Checkout repair trace](https://raw.githubusercontent.com/SammyRyuga/patchdna/293a3a7141e2096a6fc9b81a0b1ff6502a0c76b0/docs/screenshots/workbench.png)

The interactive replay and source code are both public. [PatchDNA demo](https://patchdna.vercel.app/) · [Source on GitHub](https://github.com/SammyRyuga/patchdna)
