import { useState } from 'react';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { errMsg, formatDate } from '../../utils/helpers';

export default function AuthorRequests() {
  useDocumentTitle('Writer requests');
  const { toast } = useToast();
  const [status, setStatus] = useState('Pending');
  const list = useApi(() => api.get('/author-requests', { params: { status } }), [status]);

  const decide = async (r, action) => {
    const note = action === 'reject' ? prompt('Reason (shown to the reader, optional)') : '';
    if (action === 'reject' && note === null) return;
    try {
      await api.patch(`/author-requests/${r.request_id}`, { action, note });
      toast(action === 'approve' ? `${r.full_name} can now write posts` : 'Request rejected', 'ok');
      list.reload();
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Writer requests</h1>
        <select className="input w-40" aria-label="Filter" value={status} onChange={(e) => setStatus(e.target.value)}>
          {['Pending', 'Approved', 'Rejected', ''].map((s) => <option key={s} value={s}>{s || 'All'}</option>)}
        </select>
      </div>
      <p className="muted mb-4 text-sm">Approving a request makes the reader a Contributor. Their posts are reviewed by editors. You can promote them to Author later in Manage Users.</p>
      {list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.loading && !list.data ? <Loader /> :
        list.data.length === 0 ? <EmptyState icon="✍️" title="No requests here" /> : (
          <div className="space-y-3">
            {list.data.map((r) => (
              <div key={r.request_id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p><b>{r.full_name}</b> <span className="muted text-sm">@{r.username} · {r.email} · {r.role}</span></p>
                  <span className="muted text-xs">{formatDate(r.created_at)} · {r.status}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm">{r.message}</p>
                {r.admin_note && <p className="muted mt-1 text-xs">Note: {r.admin_note}</p>}
                {r.status === 'Pending' && (
                  <div className="mt-3 flex gap-2">
                    <button className="btn-primary" onClick={() => decide(r, 'approve')}>Approve</button>
                    <button className="btn-outline" onClick={() => decide(r, 'reject')}>Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
