import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../api/axios';
import PostCard from '../../components/posts/PostCard';
import Loader from '../../components/common/Loader';
import ErrorNotice from '../../components/common/ErrorNotice';

export default function CategoryPosts() {
  const { id } = useParams();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true); setError('');
    api.get('/posts', { params: { category: id, limit: 30 } })
      .then((r) => setPosts(r.data.posts))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load category articles.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [id]);

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Category articles</h1>
      <ErrorNotice message={error} onRetry={load} />
      {loading ? <Loader /> : posts.length === 0 ? (
        <p className="py-12 text-center text-gray-500">No published articles in this category yet.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{posts.map((post) => <PostCard key={post.post_id} post={post} />)}</div>
      )}
    </div>
  );
}
