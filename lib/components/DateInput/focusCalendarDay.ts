// Moves the keyboard from a filter's typing bar into its calendar, on the day the calendar lets the keyboard land on
// (the selected day, else today); the calendar's arrows take it from there
export function focusCalendarDay(container: HTMLElement | null): void {
  container?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]')?.focus();
}
