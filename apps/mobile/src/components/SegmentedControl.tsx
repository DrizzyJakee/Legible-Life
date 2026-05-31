// Back-compat shim (design-refresh): the old SegmentedControl now forwards to the
// design-system `SegmentedTabs` (pill look). Existing call sites keep working
// while screens migrate to `SegmentedTabs` directly; this file is removed in the
// consistency sweep once no importer remains.

import { type Segment, SegmentedTabs } from '../ui';

export type { Segment };

export function SegmentedControl<T extends string>(props: {
  segments: ReadonlyArray<Segment<T>>;
  value: T;
  onChange: (key: T) => void;
  testIDPrefix?: string;
}): React.JSX.Element {
  return <SegmentedTabs variant="pill" {...props} />;
}
