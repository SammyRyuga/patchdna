# PatchDNA redesign

## What changed

The [previous homepage](screenshots/pre-redesign.png) put the empty incident ledger, placeholder counts, and guided demo on the same screen. Visitors had to leave the overview before they saw what could happen when an investigation remembered a failed fix. At mobile width, the sidebar disappeared before its contents could explain that workflow.

The redesign considered three directions:

| Direction | What it emphasized |
| --- | --- |
| Precision Engineering | A bright, restrained workspace where the replay looked like executable documentation. |
| Mission Control | A dark, full-width trace that connected the incident to the earlier failed repair. |
| Editorial Intelligence | A light product introduction, dark interactive replay, and a separate incident console. |

Editorial Intelligence was selected for its clear path from the product story to the guided run. Tactile’s evidence-led public demo, FairBill’s immediately visible product interaction, and PitchPerfect’s clear play-through entry points informed the approach. The redesigned surfaces and circuit-cover artwork were made for PatchDNA.

## Captures and checks

| Surface | Screenshot and verification |
| --- | --- |
| Landing and replay | [Desktop](screenshots/landing-redesign.png) · [Mobile](screenshots/landing-redesign-mobile.png). The replay steps respond to input and label all example evidence as synthetic. |
| Incident dashboard | [Ledger and activity](screenshots/dashboard.png). Counts come from the API and unknown memory counts are displayed as unavailable. |
| Incident workbench | [Checkout verification](screenshots/workbench.png). The capacity increase left eight connections checked out. The cleanup repair served all 24 requests with zero checked out. |
| Memory explorer | [Controlled provider fixture](screenshots/memory-fixture.png). Verified incident links, retained document selection, retrieved facts and sourced reflection against test providers. |
| Before / after | [Controlled provider fixture](screenshots/comparison-fixture.png). Both branches verified the same repair, with Checkout evidence available only in the Hindsight branch. The interface preserves that distinction even when the proposals match. |

The browser smoke test also checked dashboard navigation, the Billing handoff, nested-route refresh, missing API routes, and horizontal overflow on mobile. The controlled-provider captures show test data. Cloud provider checks require configured Hindsight and Groq API keys.
