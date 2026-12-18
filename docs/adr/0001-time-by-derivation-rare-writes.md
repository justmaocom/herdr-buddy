# Time is derived on read; state is written rarely

The stored Buddy is only an anchor: the panel always shows the Needs computed from the stored values, their `lastUpdatedAt` and the current time, with elapsed time capped at 8 hours. We write only on a care action, a setting change, or when a once-a-minute check, run only while the window is visible, sees a Need's rounded value change or the Buddy fall asleep or wake (about every 20–30 minutes awake, and every 2 minutes while asleep and recovering energy). We chose this because `setShared` re-renders every mod in the window, so a per-minute write repaints the whole app, and because measuring elapsed time from the last write makes the 8-hour cap apply to Away time while visible time counts in full.

## Considered Options

- **Persist every minute (the first draft):** repaints the whole app every minute and needs extra guards so two copies don't double-count time.
- **Write only on care actions, capping time between interactions:** passive loss could never exceed 8 hours' worth (fullness −16 from 80), so neglect could never make the Buddy Hungry or Sad.

## Consequences

- Every write must first advance the state to now (or to the last whole minute), or that time is lost. When the elapsed time was capped, the write sets the anchor to now; otherwise a second tick would count the excess again.
- Two copies checking at the same time are harmless: the second sees no rounded change and doesn't write.
