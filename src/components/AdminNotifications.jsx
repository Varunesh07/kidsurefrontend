import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import api from '../api/axios';

export default function AdminNotifications() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await api.get('/api/notifications', { params: { page }, signal: controller.signal });
        if (!controller.signal.aborted) {
          setData(response.data);
          setError('');
        }
      } catch {
        if (!controller.signal.aborted) setError('Unable to load notifications.');
      }
    }
    load();
    const timer = setInterval(load, 30000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [page, refresh, open]);

  async function markRead(id) {
    setBusy(true);
    try {
      await api.put('/api/notifications/' + (id ? id + '/read' : 'read-all'));
      setRefresh(n => n + 1);
    } catch {
      setError('Unable to mark notifications as read. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ml-auto">
      <button type="button" aria-label={`Notifications, ${data?.unread || 0} unread`} aria-expanded={open}
        onClick={() => { setPage(1); setOpen(!open); }}
        className="relative rounded-xl bg-white/10 p-3 text-white">
        <Bell size={20} />
        {!!data?.unread && <span className="absolute -right-1 -top-1 rounded-full bg-red-dark px-1.5 text-xs">{data.unread > 99 ? '99+' : data.unread}</span>}
      </button>
      {open && <section aria-label="Notification history" className="absolute right-3 top-full z-50 w-[calc(100vw-24px)] max-w-sm rounded-2xl bg-white text-ink border border-l3 shadow-xl overflow-hidden">
        <div className="flex items-center gap-2 p-4 border-b border-l3">
          <h2 className="font-bold flex-1">Notifications</h2>
          <button disabled={busy || !data?.unread} className="text-xs font-semibold text-teal-dark disabled:opacity-50" onClick={() => markRead()}>Mark all read</button>
          <button aria-label="Close notifications" onClick={() => setOpen(false)}><X size={18}/></button>
        </div>
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-l3">
          {error && <p role="alert" className="p-4 text-red-dark text-sm">{error} <button onClick={() => setRefresh(n => n + 1)}>Retry</button></p>}
          {!data && !error && <p className="p-4 text-sm">Loading…</p>}
          {data?.count === 0 && <p className="p-6 text-sm text-mid">No notifications yet.</p>}
          {data?.notifications.map(item => (
            <article key={item._id} className={`p-4 text-sm break-words ${item.readAt ? '' : 'bg-teal/10'}`}>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-1">{item.message}</p>
              <div className="flex justify-between gap-2 mt-2 text-xs text-mid">
                <time>{new Date(item.createdAt).toLocaleString()}</time>
                {!item.readAt && <button disabled={busy} className="font-semibold text-teal-dark" onClick={() => markRead(item._id)}>Mark read</button>}
              </div>
            </article>
          ))}
        </div>
        {data?.count > 20 && <footer className="flex justify-between p-3 text-sm border-t border-l3">
          <button disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
          {page} / {Math.ceil(data.count / 20)}
          <button disabled={page * 20 >= data.count} onClick={() => setPage(p => p + 1)}>Next</button>
        </footer>}
      </section>}
    </div>
  );
}
