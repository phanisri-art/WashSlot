'use client';
import { BarChart, ProgressRow } from '@/components/BarChart';
import { StatCard } from '@/components/StatCard';
import { useFetch } from '@/lib/useFetch';
import { DailyPoint, HourPoint, Summary, UtilPoint } from '@/lib/types';

export default function DashboardPage() {
  const summary = useFetch<Summary>('/admin/analytics/summary');
  const daily = useFetch<DailyPoint[]>('/admin/analytics/daily?days=14');
  const peak = useFetch<HourPoint[]>('/admin/analytics/peak-hours?days=28');
  const util = useFetch<UtilPoint[]>('/admin/analytics/utilization?days=7');

  const s = summary.data;
  const avgUtil =
    util.data && util.data.length
      ? Math.round((util.data.reduce((a, u) => a + u.utilizationPercent, 0) / util.data.length) * 10) / 10
      : 0;

  return (
    <>
      <h1>Dashboard</h1>
      {summary.error ? <div className="alert">{summary.error}</div> : null}
      <section className="grid cards">
        <StatCard label="Total students" value={s?.totalStudents ?? '-'} />
        <StatCard label="Today's bookings" value={s?.todayBookings ?? '-'} />
        <StatCard label="Active bookings" value={s?.activeBookings ?? '-'} hint="upcoming or running" />
        <StatCard label="Machine utilization" value={`${avgUtil}%`} hint="last 7 days" />
        <StatCard label="Available machines" value={s?.availableMachines ?? '-'} hint={s ? `${s.inUseMachines} in use` : undefined} />
        <StatCard label="In maintenance" value={s?.maintenanceMachines ?? '-'} />
      </section>
      <section className="grid two">
        <div className="card">
          <h2>Bookings per day (14 days)</h2>
          <BarChart data={(daily.data ?? []).map((d) => ({ label: d.date.slice(5), value: d.total }))} />
        </div>
        <div className="card">
          <h2>Peak usage hours (28 days)</h2>
          <BarChart data={(peak.data ?? []).map((h) => ({ label: String(h.hour), value: h.bookings }))} />
        </div>
      </section>
      <section className="card">
        <h2>Machine utilization (7 days)</h2>
        {(util.data ?? []).map((u) => (
          <ProgressRow key={u.machineId} label={u.name} percent={u.utilizationPercent} detail={`${u.bookedSlots}/${u.capacitySlots} slots`} />
        ))}
        {util.data && util.data.length === 0 ? <p className="muted">No machines yet.</p> : null}
      </section>
    </>
  );
}
