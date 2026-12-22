'use client';
import { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/lib/api';
import { fmtDateTime } from '@/lib/format';
import { Booking, Machine, Paged } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';

export default function BookingsPage() {
  const [status, setStatus] = useState('');
  const [machineId, setMachineId] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);

  const machines = useFetch<Machine[]>('/machines');
  const qs = new URLSearchParams({ page: String(page), pageSize: '20' });
  if (status) qs.set('status', status);
  if (machineId) qs.set('machineId', machineId);
  if (date) qs.set('date', date);
  const { data, error, loading, reload } = useFetch<Paged<Booking>>(`/admin/bookings?${qs.toString()}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  async function cancel(id: string) {
    if (!window.confirm('Cancel this booking? The student will be notified and the waiting list will be promoted.')) return;
    setActionError(null);
    try {
      await api(`/admin/bookings/${id}/cancel`, { method: 'POST' });
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not cancel');
    }
  }

  return (
    <>
      <h1>Bookings</h1>
      <div className="row wrap">
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All statuses</option>
          {['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={machineId} onChange={(e) => { setPage(1); setMachineId(e.target.value); }}>
          <option value="">All machines</option>
          {(machines.data ?? []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => { setPage(1); setDate(e.target.value); }} />
        {date || status || machineId ? <button className="btn btn-ghost" onClick={() => { setDate(''); setStatus(''); setMachineId(''); setPage(1); }}>Clear</button> : null}
      </div>
      {error || actionError ? <div className="alert">{error ?? actionError}</div> : null}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>When</th><th>Machine</th><th>Student</th><th>Status</th><th /></tr></thead>
          <tbody>
            {(data?.items ?? []).map((b) => (
              <tr key={b.id}>
                <td>{fmtDateTime(b.startsAt)}</td>
                <td>{b.machine.name}</td>
                <td>{b.user.name}<div className="muted small">{b.user.email}{b.user.roomNumber ? ` · ${b.user.roomNumber}` : ''}</div></td>
                <td><StatusBadge status={b.status} /></td>
                <td>{b.status === 'CONFIRMED' ? <button className="btn btn-danger" onClick={() => cancel(b.id)}>Cancel</button> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && data?.items.length === 0 ? <p className="muted pad">No bookings match these filters.</p> : null}
      </div>
      <div className="row between">
        <span className="muted">{data ? `${data.total} bookings` : ''}</span>
        <div className="row">
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">Page {page} / {pages}</span>
          <button className="btn btn-ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
    </>
  );
}
