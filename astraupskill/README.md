# jstrain3.0: safe cart and checkout

This course follows the staged Express storefront in `server/`. The bounded change has two parts. Cart routes validate JSON values as positive safe integers before querying or writing SQLite. Checkout re-reads the cart inside one better-sqlite3 transaction, validates every persisted line, inserts the order and items, decrements stock with a `stock >= quantity` predicate, then clears the cart. A failed line rolls back the order, item rows, stock, and cart together. The client remains a Vite/React demo; feature flags are UI behavior, not authorization.

Read the chapters in order: [01-CODEBASE-MAP.md](01-CODEBASE-MAP.md) maps imports and boundaries; [02-CONCEPTS.md](02-CONCEPTS.md) explains validation and transactions; [03-WORKED-CHANGE.md](03-WORKED-CHANGE.md) traces the implementation; [04-TESTING-AND-DEBUGGING.md](04-TESTING-AND-DEBUGGING.md) gives finite checks; [05-PRACTICE.md](05-PRACTICE.md) sets exercises; [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md) supplies matched answers; [07-TRACE-LAB.md](07-TRACE-LAB.md) walks a request; and [VERIFICATION.md](VERIFICATION.md) records evidence and limits.

The source snapshots in [snapshots](snapshots) are byte copies of the original files before the staged edit. The tests use a temporary file under the OS temp directory or pure validation functions, and route cases invoke the production routers and app through their database/auth seams without a listener. They do not run `seed.js`, delete `server/data/store.db`, call a payment provider, or claim a multi-process concurrency proof. The database schema stores REAL dollar values, so this change preserves that public contract and does not silently migrate money to cents.

The intended learning result is a reviewable invariant: a request may be malformed, a legacy cart row may be hostile, or stock may change before the conditional update. In each case the response is bounded and the durable state is either unchanged or contains the complete successful order. The app's demo JWT secret and default database remain development conveniences; production authentication, payment authorization, and a cross-process test are outside this slice.

Source references for the exercises are [cart.js](../server/src/routes/cart.js), [orders.js](../server/src/routes/orders.js), [cartValidation.js](../server/src/services/cartValidation.js), and the focused [cart-validation.test.mjs](../server/tests/cart-validation.test.mjs). Compare them with the corresponding files in [snapshots](snapshots) when reviewing the patch. The evidence summaries are the JSON files in [evidence](evidence); see [VERIFICATION.md](VERIFICATION.md).

## Prerequisites and glossary

**Prerequisites:** JavaScript ES modules and Express routers; SQL `INSERT`, `UPDATE` and `WHERE`; 400, 401 and 409; Node's test runner. A separate SQL course is useful before this one for the data modelling, but none is included in this repository.

| term | meaning | where in this project |
| --- | --- | --- |
| input boundary | where unknown JSON becomes a trusted value; nothing reaches SQL before it | `positiveSafeInteger` in `server/src/services/cartValidation.js` |
| positive safe integer | this project's usable quantity: a safe integer of at least one | `Number.isSafeInteger(value) && value >= 1` in `cartValidation.js` |
| persisted-state preflight | revalidating stored rows, because a legacy row is untrusted input too | the `positiveSafeInteger(existing.quantity, ...)` call in `server/src/routes/cart.js` |
| cart line validation | the requested quantity checked against the stock the product shows | `validateCartLine(quantity, stock, name)` in `cartValidation.js` |
| typed error | a named error class so the route can map a cause to a status | `CartValidationError` and `InsufficientStockError` in `cartValidation.js` |
| re-read inside the transaction | reloading the cart under the write lock before pricing it | the cart `SELECT` inside `checkout` in `server/src/services/checkout.js` |
| immediate transaction | taking the SQLite write lock up front rather than upgrading later | `createOrder.immediate(userId)` in `server/src/services/checkout.js` |
| conditional update | decrementing stock with a guard in the `WHERE`, so no oversell is written | `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?` in `checkout.js` |
| changes count | how many rows a statement touched, which is how refusal is reported | `if (changed.changes !== 1)` in `server/src/services/checkout.js` |
| atomic rollback | one bad line undoes order, items, stock and the cart clear together | the throw inside `database.transaction(...)` in `checkout.js` |
| owner scope | every cart and order query keyed by the authenticated user id | `req.user.id` in `server/src/routes/cart.js` and `server/src/routes/orders.js` |
| database seam | passing database and auth into the router so tests use a temporary file | `createCartRouter(database, authMiddleware)` in `server/src/routes/cart.js` |

## Follow the implementation

Read the [checkout service](../server/src/services/checkout.js), [validator](../server/src/services/cartValidation.js), and [complete regression fixture](../server/tests/cart-validation.test.mjs) alongside the nine chapters. The [verification record](VERIFICATION.md) includes the final six-test result and client build, recorded as JSON summaries. Start with malformed cart input, then follow persisted-state preflight, successful checkout and finally the injected second-line failure. Explain exactly which writes happened in each trace before discussing atomicity.
