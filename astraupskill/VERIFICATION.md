# Verification and limits

Run these commands from the project root using Node 22.16, the version used for the recorded review. Installation uses each existing package lockfile. The server test uses better-sqlite3, so installation must complete before running it.

```powershell
npm ci --prefix server --prefer-offline
npm test --prefix server      # = node --test tests/*.test.mjs (Node 22 expands the glob itself; a bare directory argument is rejected)
npm ci --prefix client --prefer-offline
npm run build --prefix client
```

The [server output](evidence/luna-server-final-check-20260912.log) records six discovered tests, six passes and zero failures. The [client build](evidence/root-client-build-01.log) completed successfully. Five additional syntax checks passed for the cart route, order route, checkout service, validator and server entry point. Exact commands, working directories, exit statuses and logs are bundled beside [results.json](evidence/results.json). These are finite local checks; the client build does not exercise a browser or deployed server.

The actual test fixture creates a unique directory under the operating system temporary directory, opens a SQLite file through createDatabase, initializes the actual schema and inserts explicit users/products. It injects this connection and an actor into real cart/order routers. The unexpected-error case invokes the real app factory and its error middleware. Teardown closes the connection before removing only the fixture directory. Importing the lazy default database and guarded entry point does not initialize the canonical server/data/store.db. No seed/reset command was run.

Coverage includes strict quantities, ownership-scoped PATCH, accumulated cart stock, a successful checkout, negative persisted quantity, persisted-price multiplication overflow, insufficient stock, and rollback after a second-line SQL trigger failure. The last case proves that earlier order/line writes and a first stock decrement are restored. Preflight validation alone would not prove that rollback behavior. There is no separate accumulated-total overflow test or forced zero-row conditional UPDATE test.

Identity is injected; JWT parsing and a real network listener are outside this suite. The app database seam applies to cart/order routes, while other demo routes retain default storage. REAL dollar amounts, demo JWT fallback, feature flags, payment integration, durable idempotency and cross-process contention are documented limits. Unexpected errors return generic 500 responses; durable structured error logging is not implemented. The immediate transaction coordinates SQLite writes on the current database, without making an external payment part of that transaction. Original source bytes are preserved in snapshots for the worked-change comparison.
