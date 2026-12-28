const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

/** Date and time in the time zone of the viewer. */
export const formatExactDate = (date: Date) => format.format(date);
