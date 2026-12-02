# Self-hosted preparation boundary

The [environment contract](../environment.json) remains disabled.
This manifest is a local, non-networked demonstration of the engineering
tooling, not a running agent platform. No provider or unattended agent is
qualified. A future host must enforce allowed paths, least privilege,
network restrictions, secret isolation, log retention and human release gates.
Confirm those controls with negative tests before enabling execution.
No operational records may be transmitted to a model.

The compose profile requires an explicitly selected local image containing
Python 3.10 or newer and Node.js. Qualify and pin the image digest before
use. It runs a read-only route check and exits; it does not start an agent.
