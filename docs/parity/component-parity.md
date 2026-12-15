# Components

See [component index](../angular-parity.md) for source navigation and [the decision manifest](angular-baseline.json) for implementation, missing aliases and evidence. Internal ɵ exports need separate review. An entry point may expose more than one component.

## Verified utilities

The [data-state comparison](../../projects/sdcorejs-react/utilities/data-state/README.md) covers the first fully verified **function**, sdIsEmpty. This does not promote any control that calls it. sdSerializeDataValue has a documented custom serialization difference. The component report is separate from the count of verified symbols.
