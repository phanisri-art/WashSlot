'use client';
import { useState } from 'react';
import { BarChart, ProgressRow } from '@/components/BarChart';
import { StatCard } from '@/components/StatCard';
import { useFetch } from '@/lib/useFetch';
import { DailyPoint, HourPoint, Summary, UtilPoint } from '@/lib/types';

export default function AnalyticsPage() {
  const [days, setDays] = useState(14);
  const summary = useFetch<Summary>('/admin/analytics/summary');
  const daily = useFetch<DailyPoint[]>(`/admin/analytics/daily?days=${days}`);
  const peak = useFetch<HourPoint[]>(`/admin/analytics/peak-hours?days=${days}`);
  const util = useFetch<UtilPoint[]>(`/admin/analytics/utilization?days=${days}`);
  const s = summary.data;

  return (
    <>
      <div className="row between">
        <h1>Analytics</h1>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>
      <section className="grid cards">
        <StatCard label="Total bookings (all time)" value={s?.totalBookings ?? '-'} />
        <StatCard label="Cancellation rate" value={s ? `${s.cancellationRate}%` : '-'} />
        <StatCard label="No-show rate" value={s ? `${s.noShowRate}%` : '-'} />
        <StatCard label="Most used machine" value={s?.mostUsedMachine?.name ?? '-'} hint={s?.mostUsedMachine ? `${s.mostUsedMachine.bookings} bookings` : undefined} />
      </section>
      <section className="card">
        <h2>Daily usage</h2>
        <BarChart data={(daily.data ?? []).map((d) => ({ label: d.date.slice(5), value: d.total }))} height={200} />
      </section>
      <section className="grid two">
        <div className="card">
          <h2>Peak hours</h2>
          <BarChart data={(peak.data ?? []).map((h) => ({ label: String(h.hour), value: h.bookings }))} />
        </div>
        <div className="card">
          <h2>Machine utilization</h2>
          {(util.data ?? []).map((u) => (
            <ProgressRow key={u.machineId} label={u.name} percent={u.utilizationPercent} detail={`${u.bookedSlots}/${u.capacitySlots}`} />
          ))}
        </div>
      </section>
      <section className="card">
        <h2>Daily breakdown</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Bookings</th><th>Completed</th><th>Cancelled</th><th>No-show</th></tr></thead>
            <tbody>
              {[...(daily.data ?? [])].reverse().map((d) => (
                <tr key={d.date}><td>{d.date}</td><td>{d.total}</td><td>{d.completed}</td><td>{d.cancelled}</td><td>{d.noShow}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
