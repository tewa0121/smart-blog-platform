import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { errMsg, formatDate } from '../../utils/helpers';

export default function MyComments() {
  useDocumentTitle('My comments');
  const { toast } = useToast();
  const list = useApi(() => api.get('/comments/mine'), []);

  const remove = async (id) => {
    if (!confirm('Delete this comment?')) return;
    try { await api.delete(`/comments/${id}`); list.reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (!list.data) return <Loader />;

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">My Comments</h1>
      {list.data.length === 0 && <EmptyState icon="💬" title="You have not commented yet" action={{ to: '/home', label: 'Find something to read' }} />}
      <div className="space-y-3">
        {list.data.map((c) => (
          <div key={c.comment_id} className="card p-4">
            <Link to={`/posts/${c.post_id}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-300">{c.post_title}</Link>
            <p className="mt-1 whitespace-pre-wrap text-sm">{c.comment_text}</p>
            <div className="muted mt-2 flex justify-between text-xs">
              <span>{formatDate(c.created_at)}</span>
              <button onClick={() => remove(c.comment_id)} className="text-red-600 hover:underline">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
