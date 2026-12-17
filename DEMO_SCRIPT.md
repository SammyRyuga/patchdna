# PatchDNA demo recording

Target 3:45, 1080p or higher. Use the real workbench and show the provider status. Begin with a clean demo bank and have the provider keys configured. Run the isolated live smoke before recording. Keep the browser zoom high enough to read test traces.

| Time | Exact on-screen action | Narration |
| --- | --- | --- |
| 0:00–0:25 | Open the landing page. Step through the synthetic replay, then click **Run guided demo**. | “I’m [name]. PatchDNA helps the person on call recover the experiments from the last incident. What did somebody try, what did it do, and is that relevant here?” |
| 0:25–0:55 | In scenario A, read the exhaustion and missing-release lines. Click **Create incident**, clear **Use Hindsight memory**, and click **Start analysis**. | “Checkout is dropping requests. The log shows a pool timeout and connections that stay checked out after the traffic drains. I’ll test an intervention that can look attractive when requests are piling up.” |
| 0:55–1:25 | Select **Increase pool capacity** and click **Run verification**. Expand the test trace. Show the failed result and the retention state. | “A bigger pool serves eight requests. Sixteen still get rejected, and all eight connections remain checked out. The test captures both the apparent improvement and the unresolved leak.” |
| 1:25–1:55 | Select **Restore connection cleanup** and run verification. Open **Memory explorer**, expand both records, and show the document IDs and final evidence. | “With cleanup restored, all 24 requests complete and the pool drains. Hindsight retained both outcomes. Each document traces back to the same incident and to the specific test result.” |
| 1:55–2:35 | Open a fresh browser session. In **Incident workbench**, select scenario B, create it, keep memory enabled and start analysis. Open a recalled checkout record. | “Billing has a different service name. The release behavior is similar. These checkout facts came back through Hindsight in a fresh investigation. Here are the IDs Groq cited and the reason the earlier repair is applicable.” |
| 2:35–3:00 | Run the proposed supported repair. If Groq asks for more evidence, state that and run **Restore connection cleanup** as an explicit operator choice. Briefly show scenario C’s drained pool. | “The current test gets the final say. For the reporting spike, the pool drains, so the same timeout points to a different mechanism.” |
| 3:00–3:45 | Open **Before / after**, select Billing and run the comparison. Show both proposals, cited evidence, attempt counts and test results. | “The two branches share the incident, model and verifier. Here’s what actually changed. If they chose the same repair, the Hindsight branch still gives us a specific earlier test to check. I want the next responder to inherit the evidence from the last one.” |

If retention or recall fails on camera, show the status and use **Retry retention** or rerun analysis after resolving the provider issue. Report the actual run in the recording.

## Video title options

- The database fix my incident agent learned to question
- My agent remembers the pool fix that failed
- Can Hindsight stop an agent repeating a bad repair?
- One database timeout, two different failures
- I tested what happens when an incident agent remembers

## Thumbnail brief

Use a 16:9 frame with a tight crop of the workbench verification cards. Feature **THE POOL FIX FAILED** and leave room for one team photo if available. Emphasize the failed trace and the Hindsight retention marker. Use a 1920×1080 output and check that the headline reads at mobile feed size.
