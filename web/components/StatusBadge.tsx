const COLORS: Record<string, string> = {
  AVAILABLE: 'green', IN_USE: 'blue', MAINTENANCE: 'amber', OUT_OF_SERVICE: 'red',
  CONFIRMED: 'blue', CHECKED_IN: 'teal', COMPLETED: 'green', CANCELLED: 'gray', NO_SHOW: 'red',
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge badge-${COLORS[status] ?? 'gray'}`}>{status.replace('_', ' ')}</span>;
}
