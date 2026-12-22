export const colors = {
  primary: '#2563eb', primaryDark: '#1d4ed8', bg: '#f4f6fb', surface: '#ffffff', text: '#1b2333', muted: '#6b768c',
  border: '#e3e8f2', danger: '#dc2626', green: '#16a34a', amber: '#d97706', teal: '#0d9488', gray: '#6b7280',
};
export const statusColor = (s: string): string =>
  ({ AVAILABLE: colors.green, IN_USE: colors.primary, MAINTENANCE: colors.amber, OUT_OF_SERVICE: colors.danger,
     CONFIRMED: colors.primary, CHECKED_IN: colors.teal, COMPLETED: colors.green, CANCELLED: colors.gray, NO_SHOW: colors.danger } as Record<string, string>)[s] ?? colors.gray;
