import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { errMsg, timeAgo } from '../../utils/helpers';
import { initials } from '../common/Avatar';

function Composer({ initial = '', placeholder, submitLabel, onSubmit, onCancel, autoFocus }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(text.trim());
      setText('');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <textarea className="input" rows="3" maxLength={2000} placeholder={placeholder} value={text} autoFocus={autoFocus}
        aria-label={placeholder} onChange={(e) => setText(e.target.value)} />
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button className="btn-primary" disabled={busy || !text.trim()}>{busy ? 'Sending…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function Comment({ c, post, canReply, onChanged, isReply }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState(null); // 'reply' | 'edit'
  const mine = user && user.user_id === c.user_id;
  const staff = user && ['Admin', 'Editor'].includes(user.role);

  const remove = async () => {
    if (!confirm('Delete this comment?')) return;
    try { await api.delete(`/comments/${c.comment_id}`); onChanged(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  const link = 'text-xs text-gray-500 hover:text-indigo-600 hover:underline dark:text-slate-400';
  return (
    <li className="flex gap-3">
      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200" aria-hidden="true">
        {initials(c.full_name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="rounded-lg bg-gray-50 p-3 dark:bg-slate-800">
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <Link to={`/authors/${c.user_id}`} className="font-medium hover:underline">{c.full_name}</Link>
            {c.user_id === post.user_id && <span className="chip">Author</span>}
            <span className="muted text-xs">{timeAgo(c.created_at)}{c.edited_at && ' · edited'}</span>
          </div>
          {mode === 'edit' ? (
            <div className="mt-2">
              <Composer initial={c.comment_text} placeholder="Edit your comment" submitLabel="Save" autoFocus
                onCancel={() => setMode(null)}
                onSubmit={async (text) => { await api.put(`/comments/${c.comment_id}`, { comment_text: text }); setMode(null); onChanged(); }} />
            </div>
          ) : (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.comment_text}</p>
          )}
        </div>
        {mode !== 'edit' && (
          <div className="mt-1 flex gap-3 pl-1">
            {canReply && user && <button className={link} onClick={() => setMode(mode === 'reply' ? null : 'reply')}>Reply</button>}
            {mine && <button className={link} onClick={() => setMode('edit')}>Edit</button>}
            {(mine || staff) && <button className="text-xs text-red-600 hover:underline" onClick={remove}>Delete</button>}
          </div>
        )}
        {mode === 'reply' && (
          <div className="mt-2">
            <Composer placeholder={`Reply to ${c.full_name}`} submitLabel="Reply" autoFocus onCancel={() => setMode(null)}
              onSubmit={async (text) => {
                await api.post(`/comments/post/${post.post_id}`, { comment_text: text, parent_id: c.comment_id });
                setMode(null);
                onChanged();
              }} />
          </div>
        )}
        {c.replies?.length > 0 && (
          <ul className="mt-3 space-y-3">
            {c.replies.map((r) => (
              <Comment key={r.comment_id} c={r} post={post} canReply={canReply} onChanged={onChanged} isReply />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

// Threaded, editable, paginated comments for one post.
export default function CommentSection({ post, enabled, onCount }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (page = 1, append = false) => {
    try {
      const { data } = await api.get(`/comments/post/${post.post_id}`, { params: { page, limit: 8 } });
      setItems((cur) => (append ? [...cur, ...data.comments] : data.comments));
      setMeta({ page: data.page, pages: data.pages, total: data.total });
      onCount?.(data.total);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [post.post_id, onCount]);

  useEffect(() => { load(1); }, [load]);

  // after a change, reload every page that is currently shown
  const refresh = async () => {
    const shown = meta.page;
    await load(1);
    for (let p = 2; p <= shown; p++) await load(p, true);
  };

  const published = post.status === 'Published';
  return (
    <section id="comments" className="mt-10" aria-labelledby="comments-title">
      <h2 id="comments-title" className="mb-4 text-xl font-semibold">Comments ({meta.total})</h2>

      {published && (
        !enabled ? (
          <p className="alert-warn mb-4">Comments are turned off by the administrator.</p>
        ) : user ? (
          <div className="mb-6">
            <Composer placeholder="Join the discussion…" submitLabel="Post comment"
              onSubmit={async (text) => { await api.post(`/comments/post/${post.post_id}`, { comment_text: text }); await load(1); }} />
          </div>
        ) : (
          <p className="muted mb-4 text-sm">
            <Link to="/login" state={{ from: { pathname: `/posts/${post.post_id}` } }} className="text-indigo-600 hover:underline dark:text-indigo-300">Log in</Link> or{' '}
            <Link to="/register" className="text-indigo-600 hover:underline dark:text-indigo-300">create an account</Link> to comment.
          </p>
        )
      )}

      {error && <p className="alert-error">{error} <button className="underline" onClick={() => load(1)}>Retry</button></p>}
      {loading ? <p className="muted text-sm">Loading comments…</p> : items.length === 0 && !error ? (
        <p className="muted text-sm">No comments yet. Be the first!</p>
      ) : (
        <ul className="space-y-5">
          {items.map((c) => <Comment key={c.comment_id} c={c} post={post} canReply={enabled && published} onChanged={refresh} />)}
        </ul>
      )}
      {meta.page < meta.pages && (
        <button className="btn-outline mt-5" onClick={() => load(meta.page + 1, true)}>Show more comments</button>
      )}
    </section>
  );
}
