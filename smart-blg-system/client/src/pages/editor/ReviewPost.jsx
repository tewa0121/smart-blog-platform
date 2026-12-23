import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import MarkdownContent from '../../components/posts/MarkdownContent';
import { useToast } from '../../context/ToastContext';
import { errMsg, formatDate, imgUrl, statusColor } from '../../utils/helpers';

export default function ReviewPost() {
  useDocumentTitle('Review post');
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const post = useApi(() => api.get(`/posts/${id}`), [id]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const act = async (action) => {
    setError('');
    try {
      const r = await api.patch(`/posts/${id}/review`, { action, note });
      toast(r.data.message, 'ok');
      navigate('/dashboard/review');
    } catch (e) { setError(errMsg(e)); }
  };

  const feature = async (featured) => {
    try { await api.patch(`/posts/${id}/feature`, { featured }); toast(featured ? 'Featured on the home page' : 'Removed from featured', 'ok'); post.reload(); }
    catch (e) { setError(errMsg(e)); }
  };

  const p = post.data;
  if (post.error) return <ErrorState message={post.error} onRetry={post.reload} />;
  if (!p) return <Loader />;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <article className="card p-6 lg:col-span-2">
        {p.image && <img src={imgUrl(p.image)} alt="" className="mb-4 max-h-72 w-full rounded-lg object-cover" />}
        <span className={`rounded px-2 py-0.5 text-xs ${statusColor[p.status]}`}>{p.status}</span>
        <h1 className="mt-2 text-2xl font-bold">{p.title}</h1>
        <p className="muted mt-1 text-sm">By {p.author} • {formatDate(p.created_at)} {p.category_name && `• ${p.category_name}`} • {p.reading_time} min read</p>
        <MarkdownContent className="mt-4">{p.content}</MarkdownContent>
      </article>

      <div className="card h-fit space-y-3 p-4">
        <h2 className="font-semibold">Decision</h2>
        {error && <p className="alert-error">{error}</p>}
        <textarea className="input" rows="4" aria-label="Note to author" placeholder="Note to author (required for rejection)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Link to={`/dashboard/edit-post/${p.post_id}`} className="btn-outline w-full">✏️ Edit / fix grammar</Link>
        <button onClick={() => act('approve')} className="btn-outline w-full" disabled={p.status === 'Draft'}>✅ Approve</button>
        <button onClick={() => act('publish')} className="btn-primary w-full" disabled={p.status === 'Draft'}>🚀 Publish</button>
        <button onClick={() => act('reject')} className="btn-danger w-full" disabled={p.status === 'Draft'}>❌ Reject</button>
        {p.status === 'Draft' && <p className="muted text-xs">Drafts have not been submitted yet.</p>}
        {p.status === 'Published' && (
          <button onClick={() => feature(!p.is_featured)} className="btn-outline w-full">{p.is_featured ? '★ Remove from featured' : '☆ Feature on home page'}</button>
        )}
      </div>
    </div>
  );
}
