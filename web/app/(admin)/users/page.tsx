'use client';
import { useState } from 'react';
import { fmtDate } from '@/lib/format';
import { Paged, UserRow } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading } = useFetch<Paged<UserRow>>(`/admin/users?page=${page}&pageSize=20&search=${encodeURIComponent(query)}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <h1>Users</h1>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search); }}>
        <input placeholder="Search name, email or room" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn">Search</button>
      </form>
      {error ? <div className="alert">{error}</div> : null}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Room</th><th>Role</th><th>Bookings</th><th>Joined</th></tr></thead>
          <tbody>
            {(data?.items ?? []).map((u) => (
              <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.roomNumber ?? '-'}</td><td>{u.role}</td><td>{u._count.bookings}</td><td>{fmtDate(u.createdAt)}</td></tr>
            ))}
          </tbody>
        </table>
        {!loading && data?.items.length === 0 ? <p className="muted pad">No users found.</p> : null}
      </div>
      <div className="row between">
        <span className="muted">{data ? `${data.total} users` : ''}</span>
        <div className="row">
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">Page {page} / {pages}</span>
          <button className="btn btn-ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
    </>
  );
}
