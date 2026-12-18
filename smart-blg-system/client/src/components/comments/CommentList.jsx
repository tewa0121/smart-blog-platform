import { useState } from 'react';
import useAuth from '../../hooks/useAuth';
import api from '../../api/axios';
import { formatDate } from '../../utils/helpers';

export default function CommentList({ comments, onChanged }) {
  const { user } = useAuth();
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);

  const remove = async (id) => {
    if (!window.confirm('Delete this comment?')) return;
    setDeleting(id); setError('');
    try {
      await api.delete(`/comments/${id}`);
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not delete the comment.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      {!comments.length ? <p className="text-sm text-gray-500">No comments yet. Start the conversation.</p> : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.comment_id} className="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-semibold">{comment.full_name}</span>
                <span className="text-xs text-gray-500">{formatDate(comment.created_at)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-slate-200">{comment.comment_text}</p>
              {user && (user.user_id === comment.user_id || ['Admin', 'Editor'].includes(user.role)) && (
                <button type="button" disabled={deleting === comment.comment_id} onClick={() => remove(comment.comment_id)} className="mt-2 text-xs font-medium text-red-600 hover:underline">{deleting === comment.comment_id ? 'Deleting…' : 'Delete'}</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
