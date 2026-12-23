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

export default function AllPosts() {
  useDocumentTitle('All posts');
  const { user } = useAuth();
  const { toast } = useToast();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const posts = useApi(() => api.get('/posts/manage/all', { params: { status, search } }), [status, search]);

  const remove = async (id) => {
    if (!confirm('Delete this post permanently?')) return;
    try { await api.delete(`/posts/${id}`); toast('Post deleted', 'ok'); posts.reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">All Posts</h1>
        <div className="flex gap-2">
          <input className="input w-48" type="search" aria-label="Search posts" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-36" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {['Draft', 'Pending', 'Approved', 'Rejected', 'Published'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : posts.loading && !posts.data ? <Loader /> : (
        <PostTable posts={posts.data || []} showAuthor
          renderActions={(p) => (
            <>
              <Link to={`/posts/${p.post_id}`} className="text-indigo-600 hover:underline dark:text-indigo-300">View</Link>
              {['Pending', 'Approved'].includes(p.status) && <Link to={`/dashboard/review/${p.post_id}`} className="text-green-700 hover:underline dark:text-green-300">Review</Link>}
              <Link to={`/dashboard/edit-post/${p.post_id}`} className="text-indigo-600 hover:underline dark:text-indigo-300">Edit</Link>
              {user.role === 'Admin' && <button onClick={() => remove(p.post_id)} className="text-red-600 hover:underline">Delete</button>}
            </>
          )} />
      )}
    </div>
  );
}
