# highlight

Compared with [Angular v19 components/highlight](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/components/highlight). The files below are relative to that entry. Load the Core stylesheet once in the application.

| Angular evidence | React API | Behavior to check |
| --- | --- | --- |
| `src/highlight.component.ts` and spec | `SdHighlight` with `text` and `term`, both empty by default | Numbers stringify, nullish text is empty. Plain text including markup is preserved. Each non-overlapping literal match renders in a mark. |
| `utilities/extensions/src/text-search.ts` | `SdHighlightSegment` and `sdHighlightSegments` | Trim the term. Fold case, Vietnamese đ and combining marks while preserving original UTF-16 offsets and punctuation. Blank or mark-only terms match nothing. |

```tsx
import { SdHighlight } from '@sdcorejs/react/components/highlight';

<SdHighlight text="Đà Nẵng" term="da" />
```

A pure helper exposes the rendered segments in place of Angular's signal. The utils search alias removes punctuation and loses original offsets, so matching is local. The standalone utilities entry for search is outside this module.
