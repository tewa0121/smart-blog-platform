import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import PostTable from '../../components/posts/PostTable';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function ReviewQueue() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true); setError('');
    return api.get('/posts/manage/all')
      .then((r) => setPosts(r.data.filter((p) => ['Pending', 'Approved'].includes(p.status))))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load the review queue.'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Review Queue</h1>
      <p className="mb-4 text-sm text-gray-600 dark:text-slate-300">Pending posts need review. Approved posts are ready to be published.</p>
      <ErrorNotice message={error} onRetry={load} />
      {loading ? <Loader /> : <PostTable posts={posts} showAuthor renderActions={(post) => <Link to={`/dashboard/review/${post.post_id}`} className="btn-primary !px-3 !py-1">Review</Link>} />}
    </div>
  );
}
