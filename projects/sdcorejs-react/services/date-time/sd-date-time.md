# SdDateTimeService

Source contract from [Angular services/date-time](https://github.com/sdcorejs/sdcorejs-angular/tree/81176b46ae4ce4642163adc8b62b9a67483c4be8/versions/v19/projects/sdcorejs-angular/services/date-time), including the service, secondary index, spec and date-time guide. The conversion methods reuse DateUtilities from @sdcorejs/utils 1.3.2.

| Reference | React contract |
| --- | --- |
| Root injection and configuration | useSdDateTime reads the closest SdCoreProvider and keeps an instance per hook while timeZone is unchanged. The class also takes an explicit zone, defaulting to local. A numeric offset or unknown zone throws RangeError. |
| toFormat, parse, parseFrom | Instants with offsets, Date instances and epochs show the configured wall clock. Text without a zone uses its digits in that zone. Invalid values format to empty text or parse to null. |
| begin, end, beginOfNextDay | Return instants in the model zone. Use an exclusive start of the next day for filters. Avoid adding a fixed 24 hours at daylight-saving transitions. |
| today, now, toWallClock, fromWallClock | A picker carrier holds local Date fields. Convert to an instant before serialization. A missing or repeated wall-clock hour follows the utility and host runtime policies. |
| ɵSD_LOCAL_DATE_TIME and ɵsdInjectDateTime | Angular internal defaults and injector lookup have no public React export. Use a new local instance outside React and the hook inside it. |

```tsx
import { useSdDateTime } from '@sdcorejs/react/services/date-time';

export function Delivery({ instant }: { instant: string }) {
  const dates = useSdDateTime();
  return <time dateTime={instant}>{dates.toFormat(instant, 'dd/MM/yyyy HH:mm')}</time>;
}
```

Use the same explicit IANA zone on server and client when their host zones differ. The configuration example at `/#configuration` compares the same historical instant in Vietnam, Thailand and UTC. A fixed offset cannot replace the IANA zone history.

## Verification

An isolated Angular 19 injector ran the pinned service against the same @sdcorejs/utils 1.3.2 build as the React implementation. Two host zones, Asia/Ho_Chi_Minh and America/Los_Angeles, each yielded 987 matching comparisons. Each run used local time, UTC, Bangkok, Ho Chi Minh City, Los Angeles, New York and Sydney. Cases included invalid inputs, epoch zero, the 1960 offset difference, a historical 25-hour day and daylight-saving transitions. A fixed test clock covers now and today separately. The hook tests verify nearest-provider selection, updates and server rendering.
