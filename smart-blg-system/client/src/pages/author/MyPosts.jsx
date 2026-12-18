import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import PostTable from '../../components/posts/PostTable';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function MyPosts() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true); setError('');
    return api.get('/posts/mine', { params: { status } })
      .then((r) => setPosts(r.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load your posts.'))
      .finally(() => setLoading(false));
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const remove = async (id) => {
    if (!window.confirm('Delete this post?')) return;
    try { await api.delete(`/posts/${id}`); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Could not delete this post.'); }
  };
  const locked = (post) => user.role === 'Contributor' && ['Approved', 'Published'].includes(post.status);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{user.role === 'Contributor' ? 'My Drafts & Submissions' : 'My Posts'}</h1>
        <div className="flex gap-2">
          <select aria-label="Filter posts by status" className="input w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {['Draft', 'Pending', 'Approved', 'Rejected', 'Published'].map((item) => <option key={item}>{item}</option>)}
          </select>
          <Link to="/dashboard/create-post" className="btn-primary whitespace-nowrap">+ New</Link>
        </div>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      {loading ? <Loader /> : <PostTable posts={posts} renderActions={(post) => (
        <>
          {post.status === 'Published' && <Link to={`/posts/${post.post_id}`} className="text-indigo-600 hover:underline">View</Link>}
          {!locked(post) && <Link to={`/dashboard/edit-post/${post.post_id}`} className="text-indigo-600 hover:underline">Edit</Link>}
          <button type="button" onClick={() => remove(post.post_id)} className="text-red-600 hover:underline">Delete</button>
        </>
      )} />}
    </div>
  );
}
