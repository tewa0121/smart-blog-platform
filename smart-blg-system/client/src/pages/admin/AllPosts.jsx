import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import PostTable from '../../components/posts/PostTable';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function AllPosts() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true); setError('');
    return api.get('/posts/manage/all', { params: { status, search } })
      .then((r) => setPosts(r.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load posts.'))
      .finally(() => setLoading(false));
  }, [status, search]);
  useEffect(() => { load(); }, [load]);

  const remove = async (id) => {
    if (!window.confirm('Delete this post permanently?')) return;
    try { await api.delete(`/posts/${id}`); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Could not delete this post.'); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">All Posts</h1>
        <div className="flex gap-2">
          <input aria-label="Search posts" className="input w-48" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select aria-label="Filter posts by status" className="input w-36" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {['Draft', 'Pending', 'Approved', 'Rejected', 'Published'].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      </div>
      <ErrorNotice message={error} onRetry={load} />
      {loading ? <Loader /> : <PostTable posts={posts} showAuthor renderActions={(post) => (
        <>
          <Link to={`/posts/${post.post_id}`} className="text-indigo-600 hover:underline">View</Link>
          {['Pending', 'Approved'].includes(post.status) && <Link to={`/dashboard/review/${post.post_id}`} className="text-green-700 hover:underline">Review</Link>}
          <Link to={`/dashboard/edit-post/${post.post_id}`} className="text-indigo-600 hover:underline">Edit</Link>
          {user.role === 'Admin' && <button type="button" onClick={() => remove(post.post_id)} className="text-red-600 hover:underline">Delete</button>}
        </>
      )} />}
    </div>
  );
}
