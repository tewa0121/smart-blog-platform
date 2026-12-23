import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostTable from '../../components/posts/PostTable';
import Loader from '../../components/common/Loader';
import ErrorState from '../../components/common/ErrorState';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/helpers';

export default function MyPosts() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [status, setStatus] = useState('');
  const posts = useApi(() => api.get('/posts/mine', { params: { status } }), [status]);
  useDocumentTitle('My posts');

  const remove = async (id) => {
    if (!confirm('Delete this post?')) return;
    try { await api.delete(`/posts/${id}`); toast('Post deleted', 'ok'); posts.reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };
  const locked = (p) => user.role === 'Contributor' && ['Approved', 'Published'].includes(p.status);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{user.role === 'Contributor' ? 'My Drafts & Submissions' : 'My Posts'}</h1>
        <div className="flex gap-2">
          <select className="input w-40" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {['Draft', 'Pending', 'Approved', 'Rejected', 'Published'].map((s) => <option key={s}>{s}</option>)}
          </select>
          <Link to="/dashboard/create-post" className="btn-primary whitespace-nowrap">+ New</Link>
        </div>
      </div>

      {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : posts.loading && !posts.data ? <Loader /> : (
        <PostTable
          posts={posts.data || []}
          renderActions={(p) => (
            <>
              {p.status === 'Published' && <Link to={`/posts/${p.post_id}`} className="text-indigo-600 hover:underline dark:text-indigo-300">View</Link>}
              {!locked(p) && <Link to={`/dashboard/edit-post/${p.post_id}`} className="text-indigo-600 hover:underline dark:text-indigo-300">Edit</Link>}
              {!locked(p) && <button onClick={() => remove(p.post_id)} className="text-red-600 hover:underline">Delete</button>}
            </>
          )}
        />
      )}
    </div>
  );
}
