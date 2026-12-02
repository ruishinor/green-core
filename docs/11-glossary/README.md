# Initial glossary

- **Feature:** geometry representing a location, line or area; its meaning is separate from shape.
- **Observation:** reported information, not necessarily independently corroborated.
- **Source reference:** user-selected link to external information with provenance and version context.
- **Warning:** published advisory; spatial overlap does not establish actual impact.
- **Plan:** user-owned intended arrangements, actions and contingencies.
- **Assignment:** defined work, optionally associated with geography.
- **Brief:** current understanding, changes, uncertainty and next actions.
- **Workspace:** bounded collection of related records with defined access.
- **Saved locally:** persisted on the current device, not necessarily shared.
- **Shared:** accepted by the server, not necessarily seen by other members.

These are initial working definitions; refine through accepted decisions and tested contracts.

## Engineering distinctions
- **Validated:** relevant checks actually ran against an identified revision; this is not automatically acceptance or release.
- **Backup:** independently restorable, versioned copy; local persistence alone is not a backup.
- **Offline availability:** required local functionality and data remain accessible without connectivity; not evidence of synchronization.
- **Research candidate:** a proposal or prototype under evaluation, not an accepted decision.
- **Evidence:** attributable observations or artifacts with scope, revision and limitations; a summary or agent assertion alone is not evidence.

## Personal workspace and recovery

- **Committed record:** an item or change acknowledged by the local database transaction. A visible editable draft is not by itself a committed record.
- **Draft journal:** browser-local recovery of uncommitted text or a completed drawing; not an independent backup or a guarantee against eviction.
- **Personal archive:** versioned committed workspace snapshot, including stable identities and exact eligible pending operations; restored only into an empty destination. See the [archive contract](../09-operations/local-workspace-archive.md).
- **Geographic interchange:** GeoJSON export/import of supported geographic content; fresh import identities do not restore task relationships or constitute full workspace recovery.
- **Portable brief:** human-readable summary of committed records; does not restore a workspace or certify the accuracy of its information.
- **Task prerequisite:** an explicit relationship to another task; missing, deleted or unfinished prerequisites are unresolved rather than implicitly satisfied.
- **Observation time:** when the reported observation applies; distinct from the record creation/update time, validity limit and task deadline.

See the [design contract](../07-design/README.md) for the implemented personal-workspace behaviour and the [roadmap](../10-roadmap/product-milestones.md) for remaining acceptance.
