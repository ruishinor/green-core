// Browser journeys for communication: recreate the disposable test database, then start the API.
// Uses the same guarded reset as the integration tests (loopback only, explicit opt-in).
const setup = (await import("../tests/global-setup.ts")).default;
await setup();
await import("../apps/server/src/main.ts");
