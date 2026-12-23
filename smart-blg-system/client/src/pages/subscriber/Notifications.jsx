import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { timeAgo } from '../../utils/helpers';

export default function Notifications() {
  useDocumentTitle('Notifications');
  const navigate = useNavigate();
  const list = useApi(() => api.get('/notifications'), []);

  const open = async (n) => {
    if (!n.is_read) { await api.put(`/notifications/${n.notification_id}/read`).catch(() => {}); list.reload(); }
    if (n.link) navigate(n.link);
  };
  const readAll = async () => { await api.put('/notifications/read-all'); list.reload(); };

  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (!list.data) return <Loader />;
  const items = list.data;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {items.some((n) => !n.is_read) && <button onClick={readAll} className="btn-outline">Mark all as read</button>}
      </div>
      {items.length === 0 && <EmptyState icon="🔔" title="No notifications" text="Follow authors and topics to hear about new articles." />}
      <div className="space-y-2">
        {items.map((n) => (
          <button key={n.notification_id} onClick={() => open(n)}
            className={`card block w-full p-3 text-left transition hover:shadow ${n.is_read ? '' : '!border-indigo-300 !bg-indigo-50 dark:bg-indigo-500/10 dark:!border-indigo-500/50 dark:!bg-indigo-500/10'}`}>
            <p className="text-sm">{n.message}</p>
            <p className="muted mt-1 text-xs">{timeAgo(n.created_at)} {!n.is_read && '• New'} {n.link && '• Open →'}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
