# Local communication reference

Run with Node 24.11+ from the extracted package root.

```sh
node --test reference/workflows.test.mjs
node reference/server.mjs 4176 gc-synthetic.sqlite
```

Open [the local inbox](http://127.0.0.1:4176/) in two distinct browser profiles. Choose **Ada** in one and **Bo** in the other. One cookie is shared between tabs in a profile. Use **Liv** as consented contact, **Kim** as the excluded workspace member, and **Eli** as the outsider.

| Walkthrough | Expected state |
| --- | --- |
| Send a message from Ada to Bo, then send another marked Viktig | Both are visible after a refresh to Bo only. Important shows a prominent card and optional foreground attention. |
| Ada requests help, Bo opens after opting into sound, taps Seen and Can help | Ada sees Bo's answer. Confirming makes the agreement visible to Bo. Cancel/Done closes the request. |
| Ada checks on Bo and Liv. Bo replies Contact me | Ada sees one answer and one pending response. Liv does not see Bo's reply. |
| Ada proposes Back by for Bo and Liv. Bo agrees, Liv accepts when invited | At due time Bo sees the check. Liv sees an optional missing-response notice only if explicitly selected and agreed. Reply, extend and withdraw to test distinct outcomes. |
| Inspect as Kim and Eli | No entry, receipt or cue for these records. |

For a quick browser demo use a deadline a few minutes ahead and set grace to 1 minute. The form shows an offset-bearing ISO example, and prepopulates a valid Oslo timestamp. The production interaction would use localized calendar/time controls. For deterministic deadlines, restart and life cycle cases use the injected clock in `workflows.test.mjs`. Select another filename to get a fresh DB. All actual networking stays on loopback and fixture identities. The browser uses an available Service Worker notification request when opted in and new attention is seen during polling. It does not register remote Push subscriptions.

`store.mjs` contains the state/permission/persistence boundary. `server.mjs` has the loopback routes and background tick. `pending.mjs` saves the original confirmed operation under a scoped key. `time.mjs` validates local+offset against the IANA zone. `notification-policy.mjs` defines a generic provider payload and provider result classification. The [verification record](../verification.md) describes executed tests, blocked live loopback and acceptance still needed. The UI is a functional design artifact with synthetic copy. The browser, database, identity, store retention and queue are deliberately small lab components; carry the domain contract into the actual authenticated Green Core stack.
