import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';
import { formatDate } from '../../utils/helpers';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    return api.get('/notifications').then((r) => setItems(r.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load notifications.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const read = async (notification) => {
    if (notification.is_read) return;
    setBusy(true); setError('');
    try { await api.put(`/notifications/${notification.notification_id}/read`); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Could not update notification.'); }
    finally { setBusy(false); }
  };

  const readAll = async () => {
    setBusy(true); setError('');
    try { await api.put('/notifications/read-all'); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Could not mark notifications as read.'); }
    finally { setBusy(false); }
  };

  if (loading) return <Loader />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {items.some((item) => !item.is_read) && <button type="button" disabled={busy} onClick={readAll} className="btn-outline">Mark all as read</button>}
      </div>
      <ErrorNotice message={error} onRetry={load} />
      {!items.length && <p className="card p-6 text-center text-gray-500">No notifications yet.</p>}
      <div className="space-y-2">
        {items.map((item) => (
          <button type="button" key={item.notification_id} disabled={busy} onClick={() => read(item)}
            className={`card block w-full p-3 text-left ${item.is_read ? '' : 'border-indigo-300 bg-indigo-50 dark:bg-indigo-950/40'}`}>
            <p className="text-sm">{item.message}</p>
            <p className="mt-1 text-xs text-gray-500">{formatDate(item.created_at)} {!item.is_read && '• New'}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
