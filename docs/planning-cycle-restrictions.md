# Planning Cycle Restrictions

## Purpose

This document describes the new `Planning Cycle` protection rules added to prevent downstream planning records from becoming inconsistent after cycle updates or archival.

## Why This Change Was Added

`Planning Cycle` is the parent time boundary for:

- `Strategy Period`
- `Goal`
- `Objective`
- `Initiative`

Before this change, a cycle could be archived or its date range could be shortened without fully protecting downstream records. That created a risk where child records would remain active while their parent planning envelope no longer validly contained them.

## Implemented Rules

### 1. Archive Restriction

A `Planning Cycle` can no longer be archived if it is still in use downstream.

The archive guard now counts:

- linked `Strategy Periods`
- linked `Goals`
- linked `Objectives`
- linked `Initiatives`

If any count is non-zero, archive is blocked.

Returned error message:

`Planning Cycle is currently in use by X strategy period(s), Y goal(s), Z objective(s), and N initiative(s). Remove or re-home downstream assignments before archiving.`

### 2. Date Shrink Restriction

`Planning Cycle` dates may not be shortened in a way that excludes already-linked `Strategy Period` records.

The following checks are now enforced:

- new `EffectiveFrom` cannot be later than the earliest linked `Strategy Period.StartDate`
- new `EffectiveTo` cannot be earlier than the latest linked `Strategy Period.EndDate`

This is enforced as a hard block, not a warning.

Returned validation-style conflict messages:

- `Effective From cannot be moved later than YYYY-MM-DD while linked Strategy Periods exist.`
- `Effective To cannot be moved earlier than YYYY-MM-DD while linked Strategy Periods exist.`

### 3. Date Expand Allowed

Expanding the cycle horizon is still allowed because it does not invalidate existing child records.

Example:

- old cycle: `2026-04-01` to `2026-04-20`
- linked period: `2026-04-02` to `2026-04-18`
- updated cycle: `2026-03-28` to `2026-04-25`

This is valid.

## Behavioral Summary

### Allowed

- editing non-structural fields such as name, description, owner
- expanding cycle start earlier
- expanding cycle end later
- archiving only when there is no downstream usage

### Blocked

- archiving while linked records still exist downstream
- moving `EffectiveFrom` later than the earliest linked strategy period
- moving `EffectiveTo` earlier than the latest linked strategy period

## Backend Changes

The main implementation was added in:

- `src/Backend/Diten.Application/EnterpriseStrategy/Services/PlanningCycleServices.cs`

Added logic:

- `ValidatePlanningCycleArchiveUsageGuardAsync(...)`
- `ValidatePlanningCycleDateShrinkAsync(...)`
- downstream usage counting including initiatives

These validations are now applied during:

- `UpdatePlanningCycleAsync(...)`
- `ChangePlanningCycleStatusAsync(...)`

## Frontend Changes

Client-side early feedback was added in:

- `src/Frontend/Diten.WebUI/wwwroot/assets/js/pages/enterprise-strategy/planning-cycle-detail.js`

Added behavior:

- edit readiness panel shows shrink blockers before save
- usage summary now includes initiative counts
- archive button is disabled when downstream usage exists
- archive click shows a clear usage-based blocking message

Note:

Frontend validation is only an early UX layer. Backend remains the system-of-record protection point.

## Tests Added

Tests were added in:

- `src/Backend/Diten.Application.Tests/UnitTest1.cs`

Covered scenarios:

- archive is blocked when downstream usage exists
- date shrink is blocked when linked strategy periods would fall outside the new horizon
- date expand remains allowed

## Operational Guidance

If a business user wants to archive a cycle that already has downstream planning records, the intended sequence is:

1. re-home or close downstream records
2. archive linked strategy periods if applicable
3. archive the planning cycle last

If a business user wants to shorten the cycle horizon, they must first adjust or move the linked strategy periods so they remain fully inside the new cycle boundary.

## Design Intent

This change treats `Planning Cycle` as a protected parent planning envelope.

The goal is to preserve:

- temporal consistency
- lineage consistency
- predictable downstream planning behavior
- safer governance operations
