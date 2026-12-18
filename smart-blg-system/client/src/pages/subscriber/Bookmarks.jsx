import { useEffect, useState } from 'react';
import api from '../../api/axios';
import PostCard from '../../components/posts/PostCard';
import Loader from '../../components/common/Loader';
import { errMsg } from '../../utils/helpers';

export default function Bookmarks() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/posts/bookmarks/mine')
      .then((response) => setPosts(response.data))
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  return (
    <section>
      <h1 className="mb-2 text-2xl font-bold">Saved articles</h1>
      <p className="mb-6 text-sm text-gray-500">Your reading list, all in one place.</p>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!error && !posts.length && <div className="card p-8 text-center"><p className="font-semibold">No saved articles yet</p><p className="mt-1 text-sm text-gray-500">Open an article and choose “Save for later” to build your reading list.</p></div>}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{posts.map((post) => <PostCard key={post.post_id} post={post} />)}</div>
    </section>
  );
}
