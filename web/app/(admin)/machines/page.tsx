'use client';
import { FormEvent, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/lib/api';
import { fmtDateTime, toIsoFromLocalInput } from '@/lib/format';
import { Machine, MachineStatus, MaintenanceRecord } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';

const STATUSES: MachineStatus[] = ['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'OUT_OF_SERVICE'];

function MachineCard({ machine, onChanged }: { machine: Machine; onChanged: () => void }) {
  const [status, setStatus] = useState<MachineStatus>(machine.status);
  const [reason, setReason] = useState('');
  const [name, setName] = useState(machine.name);
  const [location, setLocation] = useState(machine.location ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showMaint, setShowMaint] = useState(false);
  const history = useFetch<MaintenanceRecord[]>(showMaint ? `/machines/${machine.id}/maintenance` : null);
  const [mReason, setMReason] = useState('');
  const [mStart, setMStart] = useState('');
  const [mEnd, setMEnd] = useState('');

  async function run(fn: () => Promise<string>) {
    setMsg(null);
    try {
      setMsg({ ok: true, text: await fn() });
      onChanged();
      if (showMaint) await history.reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Failed' });
    }
  }

  const saveDetails = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api(`/machines/${machine.id}`, { method: 'PATCH', body: JSON.stringify({ name, location }) });
      return 'Details saved';
    });
  };
  const applyStatus = () =>
    void run(async () => {
      const r = await api<{ cancelledBookings: number }>(`/machines/${machine.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: reason || undefined }),
      });
      return r.cancelledBookings ? `Status updated. ${r.cancelledBookings} booking(s) cancelled and students notified.` : 'Status updated';
    });
  const schedule = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await api<{ cancelledBookings: number }>(`/machines/${machine.id}/maintenance`, {
        method: 'POST',
        body: JSON.stringify({ reason: mReason, startsAt: toIsoFromLocalInput(mStart), endsAt: toIsoFromLocalInput(mEnd) }),
      });
      setMReason(''); setMStart(''); setMEnd('');
      return `Maintenance scheduled. ${r.cancelledBookings} booking(s) cancelled.`;
    });
  };

  return (
    <div className="card">
      <div className="row between">
        <h2>{machine.name}</h2>
        <StatusBadge status={machine.effectiveStatus} />
      </div>
      <form className="row wrap" onSubmit={saveDetails}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required minLength={2} />
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" />
        <button className="btn btn-ghost">Save details</button>
      </form>
      <div className="row wrap">
        <select value={status} onChange={(e) => setStatus(e.target.value as MachineStatus)}>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (for maintenance)" />
        <button className="btn" onClick={applyStatus} disabled={status === machine.status}>Apply status</button>
      </div>
      <button className="btn btn-ghost" onClick={() => setShowMaint(!showMaint)}>{showMaint ? 'Hide maintenance' : 'Maintenance schedule & history'}</button>
      {showMaint ? (
        <div className="subpanel">
          <form className="row wrap" onSubmit={schedule}>
            <input value={mReason} onChange={(e) => setMReason(e.target.value)} placeholder="Reason" required minLength={3} />
            <input type="datetime-local" value={mStart} onChange={(e) => setMStart(e.target.value)} required />
            <input type="datetime-local" value={mEnd} onChange={(e) => setMEnd(e.target.value)} required />
            <button className="btn">Schedule</button>
          </form>
          <ul className="plain">
            {(history.data ?? []).map((h) => (
              <li key={h.id}>
                <strong>{h.reason}</strong>
                <div className="muted small">{fmtDateTime(h.startsAt)} → {h.endsAt ? fmtDateTime(h.endsAt) : 'ongoing'}</div>
              </li>
            ))}
            {history.data && history.data.length === 0 ? <li className="muted">No maintenance records.</li> : null}
          </ul>
        </div>
      ) : null}
      {msg ? <div className={msg.ok ? 'notice' : 'alert'}>{msg.text}</div> : null}
    </div>
  );
}

export default function MachinesPage() {
  const { data, error, reload } = useFetch<Machine[]>('/machines');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    setAddError(null);
    try {
      await api('/machines', { method: 'POST', body: JSON.stringify({ name, location: location || undefined }) });
      setName(''); setLocation('');
      await reload();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Could not add machine');
    }
  }

  return (
    <>
      <h1>Machines</h1>
      {error ? <div className="alert">{error}</div> : null}
      <div className="grid two">
        {(data ?? []).map((m) => <MachineCard key={`${m.id}:${m.status}:${m.name}`} machine={m} onChanged={() => void reload()} />)}
      </div>
      <form className="card row wrap" onSubmit={add}>
        <h2 className="grow">Add machine</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required minLength={2} />
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" />
        <button className="btn">Add</button>
        {addError ? <div className="alert full">{addError}</div> : null}
      </form>
    </>
  );
}
