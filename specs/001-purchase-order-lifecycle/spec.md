# Feature Specification: Purchase Order Lifecycle

**Feature Branch**: none created yet

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "The life of a purchase order. The planner writes a draft and submits it. The supplier confirms it, and later ships it. The warehouse receives it. The planner may cancel an order if it's not shipped. Received and cancelled are final. Every other step is refused, with the reason. If somebody else was faster, the step is refused too, and the caller must load the order again. Every step is written down: who, when, from what, to what. Nobody can change that history. A supplier never learns that another supplier's order exists. Keep the spec short."

## The allowed steps

This table is the complete list. Any step not in it is refused.

| Step | Who | From | To |
|------|-----|------|----|
| Create | Planner | (nothing) | draft |
| Submit | Planner | draft | submitted |
| Confirm | The order's supplier | submitted | confirmed |
| Ship | The order's supplier | confirmed | shipped |
| Receive | The order's warehouse | shipped | received (final) |
| Cancel | Planner | draft, submitted or confirmed | cancelled (final) |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - From draft to received (Priority: P1)

The planner, the supplier and the warehouse each do their own step until the goods have arrived.

**Why this priority**: Without this path, no order can be completed.

**Independent Test**: Take one order through all steps, each done by the right party.

**Acceptance Scenarios**:

1. **Given** a valid new order, **When** the planner creates it, **Then** it is a draft.
2. **Given** a draft, **When** the planner submits it, the supplier confirms and ships it, and the warehouse receives it, **Then** the order has the matching status after each step and ends as received, with its goods added to the warehouse's stock.
3. **Given** a submitted order, **When** the supplier tries to ship it, **Then** the step is refused, the reason says it must be confirmed first, and the order is unchanged.
4. **Given** a submitted order, **When** the planner tries to confirm it, **Then** the step is refused and the reason says only the supplier may do this.

---

### User Story 2 - Suppliers stay separate (Priority: P1)

A supplier works only with its own orders and cannot find out that others exist.

**Why this priority**: Suppliers compete. One leak breaks their trust.

**Independent Test**: As supplier B, try to read and to change an order of supplier A, then do the same with an order that doesn't exist. Compare the answers.

**Acceptance Scenarios**:

1. **Given** an order of supplier A, **When** supplier B reads it, reads its history or tries any step on it, **Then** the answer is the same as for an order that doesn't exist.

---

### User Story 3 - Cancel an order (Priority: P2)

The planner stops an order that is no longer needed, as long as it hasn't shipped.

**Why this priority**: Plans change, but the main path works without it.

**Independent Test**: Try to cancel one order in each status.

**Acceptance Scenarios**:

1. **Given** a draft, submitted or confirmed order, **When** the planner cancels it, **Then** it is cancelled.
2. **Given** a shipped, received or cancelled order, **When** the planner cancels it, **Then** the step is refused with the reason.

---

### User Story 4 - Somebody else was faster (Priority: P2)

Nobody can act on an old view of an order.

**Why this priority**: Two people working at once must not overwrite each other.

**Independent Test**: Load one order twice, do a step from the first view, then a step from the second.

**Acceptance Scenarios**:

1. **Given** the planner and the supplier both loaded a submitted order, **When** the supplier confirms it and the planner then cancels from the old view, **Then** the cancel is refused and the reason says to load the order again.
2. **Given** the planner has loaded the order again, **When** they cancel the confirmed order, **Then** it is cancelled.

---

### User Story 5 - Read the history (Priority: P3)

Anyone who may see an order can see how it got to its current status.

**Why this priority**: It settles disputes, but the steps themselves come first.

**Independent Test**: Complete an order, read its history, then try to change it.

**Acceptance Scenarios**:

1. **Given** a received order, **When** its history is read, **Then** it shows five entries in order, from created to received, each with who, when, from what and to what.
2. **Given** any history entry, **When** any party tries to change or remove it, **Then** this fails and the entry is unchanged.

### Edge Cases

- **Two steps at the same moment**: exactly one succeeds. The other is refused as in User Story 4.
- **The same receipt sent twice** (for example after a lost connection): the caller hears that the order was already received. Stock and history are not added twice.
- **A warehouse asks for another warehouse's order**: same answer as for an order that doesn't exist.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST allow only the steps in the table above, each only by the party named there.
- **FR-002**: The system MUST refuse every other step, leave the order unchanged, and give a reason the caller can understand.
- **FR-003**: Every step on an existing order MUST state which status of the order the caller saw. If the order has changed since, the system MUST refuse the step and tell the caller to load the order again.
- **FR-004**: Every successful step, including creation, MUST add one history entry: who, when, from what, to what. The step and its entry MUST succeed or fail together.
- **FR-005**: No party may change or remove a history entry.
- **FR-006**: Whoever may see an order MUST be able to read its history, and nobody else.
- **FR-007**: For a party that may not see an order, every answer MUST be the same as for an order that doesn't exist.
- **FR-008**: Receiving an order MUST also add its goods to the warehouse's stock. Both succeed or fail together.

### Key Entities

- **Purchase order**: what is ordered, from which supplier, for which warehouse, with one status and a version that changes with every step.
- **History entry**: one completed step of one order: who, when, from status, to status.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Of the 90 combinations of 5 steps (all except create), 6 statuses and 3 parties, exactly the 7 allowed ones succeed. The other 83 are refused with a reason.
- **SC-002**: When two parties act on the same version of an order at the same moment, exactly one succeeds in 100% of 100 attempts.
- **SC-003**: For 100% of orders, the history leads without gaps from creation to the current status.
- **SC-004**: In 100% of tests, a supplier gets the same answer for another supplier's order as for one that doesn't exist.

## Assumptions

- "Who" is the party: the planner, or which supplier or warehouse. Naming the person needs a login, which is a separate feature.
- Refused steps are not in the history, because nothing happened to the order.
- Who can see which orders stays as it is today. This means a supplier can already see its own orders while they are drafts.
- An order is shipped and received as a whole. Partial deliveries are out of scope.
- Out of scope: editing or deleting a draft, a supplier rejecting an order, and notifications.
