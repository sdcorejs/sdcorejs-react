# 001 boundaries

Decision 001 · Use one canonical React implementation. React context permits isolated roots and SSR. Vendor props and service implementations remain private to ease upgrades. Angular Material and imports from sibling repositories are excluded. Use @sdcorejs/utils subpaths for shared semantics. A separate source tree per React major would multiply drift. Revisit compatibility when the peer matrix shows a real incompatibility.
