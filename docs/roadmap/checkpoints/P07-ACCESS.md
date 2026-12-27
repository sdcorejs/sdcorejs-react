# Development checkpoint · P07-ACCESS

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-24-p07-access.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `components/autoid-inspector`, `components/view-tabs`, `modules/auth`, `modules/icon`, `modules/keycloak` and `modules/permission`.

This is part A of batch 3 of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md).

| Part | Guide |
| --- | --- |
| Permissions | [sd-permission.md](../../../projects/sdcorejs-react/modules/permission/sd-permission.md) |
| Sign-in | [sd-auth.md](../../../projects/sdcorejs-react/modules/auth/sd-auth.md) |
| Keycloak | [sd-keycloak.md](../../../projects/sdcorejs-react/modules/keycloak/sd-keycloak.md) |
| Icons | [sd-icon.md](../../../projects/sdcorejs-react/modules/icon/sd-icon.md) |
| Saved views | [sd-view-tabs.md](../../../projects/sdcorejs-react/components/view-tabs/sd-view-tabs.md) |
| Inspector for test IDs | [sd-autoid-inspector.md](../../../projects/sdcorejs-react/components/autoid-inspector/sd-autoid-inspector.md) |

`keycloak-js` 26 is a new optional package. Only `@sdcorejs/react/modules/keycloak` needs it.

The batch belongs to 1.0.0, which the owner releases after the whole roadmap is done.

Next action — The [tab router](P04-TAB-ROUTER.md) (part B) and the layout module (part C) of batch 3.
