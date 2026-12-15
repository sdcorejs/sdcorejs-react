# Development checkpoint · P03-SEARCH-READS

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-15-p03-search-reads.md)

Fixed selected labels that reverted to raw keys after the popup closed. Both controls retain accepted records across searches and support retry per failure. The two warehouse lookups exercise this behavior. Overall progress remains 34 of 167 tasks with P01, P02 and P08 complete.

Next action — Continue P03-023. Compare forms/select/src/select-footer-action.directive.ts and shouldRenderFooterAction with the React renderFooter callback. Cover asynchronous predicates and stale results. Revisit keyboard and retry behavior with P03-006. Use the existing branch and preserve the read-only Angular and Utils trees.
