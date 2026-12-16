import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';
import { formatDate } from '../../utils/helpers';

export default function MyComments() {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    return api.get('/comments/mine').then((r) => setComments(r.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load your comments.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (id) => {
    if (!window.confirm('Delete this comment?')) return;
    try { await api.delete(`/comments/${id}`); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Could not delete this comment.'); }
  };

  if (loading) return <Loader />;
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">My Comments</h1>
      <ErrorNotice message={error} onRetry={load} />
      {!comments.length && <p className="card p-6 text-center text-gray-500">You have not commented yet.</p>}
      <div className="space-y-3">
        {comments.map((comment) => (
          <div key={comment.comment_id} className="card p-4">
            <Link to={`/posts/${comment.post_id}`} className="font-medium text-indigo-600 hover:underline">{comment.post_title}</Link>
            <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700 dark:text-slate-200">{comment.comment_text}</p>
            <div className="mt-2 flex justify-between text-xs text-gray-500">
              <span>{formatDate(comment.created_at)}</span>
              <button type="button" onClick={() => remove(comment.comment_id)} className="text-red-600 hover:underline">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
