# Phase 5C Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Continue after each green checkpoint; stop on unexplained regressions or security concerns.

**Goal:** Redesign the six management routes and account dialog without changing their contracts.

**Architecture:** Use the existing V2 theme and MUI. Share list and dialog presentation; retain page-owned effects, reducers, validation and handlers.

**Spec:** Human Phase 5C implementation approval, [Project Rules](../PROJECT-RULES.md), [Regression Gate](../REGRESSION-GATE.md), [Design System V2](../19-LAWET-DESIGN-SYSTEM-V2.md), [frozen inventory](before/management/management-visual.json).

## Global Constraints

No dependencies, commits, pushes, deployment or Phase 6A. No backend changes in presentation checkpoints; [5C-S1](../49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) is a separate authorization exception. Preserve routes, roles, REST/socket contracts and frozen evidence. Every new browser build: threshold maintenance first; exact seven-reference comparison. Ordinary journeys: threshold zero and loopback-only fixtures.

## Review Focus

- Long and missing data must remain usable at 320 CSS px and native 200% zoom.
- Table scroll must not change pagination or focus traversal.
- Shared dialogs must preserve inspector and account behavior.
- QR state and disconnected/timeout actions must retain their existing transitions without exporting QR content.
- Settings permission denial must not expose controls or result in a new request contract.

## Checkpoints

**Status:** 5C.1 targeted replay passed on the [isolated candidate](checkpoint-1/build-path.txt). The separately approved [Settings containment](../49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#resumed-validation) passed disposable validation and the standard replay. Resume 5C.2, then 5C.3 and final validation. Production remains no-go.

- [x] **5C.1 Contacts & Users:** `pages/{Contacts,Users}`, `components/{ContactModal,UserModal}`; scoped list and dialog presentation. [Frozen replay and red assertion](attempts/functional-1-v2/red.txt); [candidate management journeys](checkpoint-1/functional/management-1.json) and [inspector parity](checkpoint-1/inspector/inspector.json) passed. Matched visuals remain part of the final gate.
- [x] **5C.2 Connections & Queues:** `pages/{Connections,Queues}`, `components/{WhatsAppModal,QueueModal,QrcodeModal}`. The approved baseline failed the visible status assertion. The isolated candidate passed exact maintenance (7/7) and all four focused journeys, retaining inherited detail reads and QR transitions. See [resumed validation](../47-LAWET-PHASE-5C-VALIDATION.md#resumed-validation).
- [x] **5C.3 Quick Answers & Settings:** `pages/{QuickAnswers,Settings}`, `components/QuickAnswersModal`. The grouped Settings assertion failed on the approved baseline. The corrected candidate passed exact maintenance (7/7), four focused journeys and Composer for both roles. See [resumed validation](../47-LAWET-PHASE-5C-VALIDATION.md#resumed-validation).
- [x] **Final:** The isolated candidate passed strict maintenance first (7/7), the standard gate, 12 management journeys and the matched 59-frame visual inventory plus five additional states. Breakpoint, keyboard, focus, contrast, clipping and raw/default gzip entry measurements are recorded in [implementation](../46-LAWET-PHASE-5C-IMPLEMENTATION.md#final-candidate), [validation](../47-LAWET-PHASE-5C-VALIDATION.md#final-candidate), [visual review](../48-LAWET-PHASE-5C-VISUAL-REVIEW.md#final-native-captures) and [Settings containment](../49-LAWET-SETTINGS-SECURITY-CONTAINMENT.md#final-phase-5c-cross-check). Recommend human review only. Phase 6A remains unstarted; production remains no-go.
