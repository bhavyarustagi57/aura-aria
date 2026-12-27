# Decisions behind Aria

The caller wants an accurate answer without repeating the order number. The shift lead wants to adjust the next reply, inspect any action and see who still needs help.

### 1. Keep speech in Chrome

Browser speech APIs make it possible to try the demo without a login or a key. A hosted streaming model would handle more accents and give more consistent voices, but it would need a token service and a usage budget. I kept a typed path through the same dialogue engine so I can isolate a recognition error from a policy error.

### 2. Bound what the manager can change

I rejected sending unrestricted manager text to a model that can cancel an order. The panel can change phrasing and extract a structured offer. A separate function checks the verified ID, pending ID, explicit confirmation and current status before writing. The cost is a smaller vocabulary. A caller asking for an unfamiliar exception may need an agent.

### 3. Use local storage for this simulation

A shared database would let two reviewers accidentally change each other’s test orders. Here each browser gets its own six fixtures. The dashboard is useful on the same device, but a supervisor on another laptop cannot see those calls. The last intent determines each call’s category, so a call with two questions only counts once.

### An AI mistake caught by a test

The first parser treated a four-digit number as a phone suffix even in “cancel order 9999”. After a successful lookup for 103, it reused the previous order and offered to cancel the face wash. The regression test failed because the reply still contained “Green”. The fix clears the verified identity on an invalid switch. Run the malformed-order test in orders.test.mjs to reproduce the check.

### What breaks at 50 simultaneous calls?

The first failure is consistency. Two browsers can both report that the same order was cancelled. They have independent copies. For shared orders I would verify on a server, issue a short-lived confirmation bound to the call and order, and update only a row still in Processing in a transaction. Each request needs an idempotency key. Then I would load-test speech quotas, speech-end to first-audio latency and interruption accuracy with overlapping calls.
