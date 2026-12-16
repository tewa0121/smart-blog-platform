import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../api/axios';
import PostCard from '../../components/posts/PostCard';
import Loader from '../../components/common/Loader';
import Seo from '../../components/common/Seo';
import { errMsg, formatDate } from '../../utils/helpers';

export default function AuthorProfile() {
  const { username } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true); setError('');
    api.get(`/authors/${encodeURIComponent(username)}`)
      .then((response) => setData(response.data))
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) return <Loader />;
  if (error || !data) return <p role="alert" className="py-12 text-center text-red-600">{error || 'Author not found.'}</p>;

  return (
    <section>
      <Seo title={`${data.author.full_name} — Author`} description={`Read published articles by ${data.author.full_name} on Smart Blog.`} />
      <header className="mb-8 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-900 p-7 text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold">{data.author.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
        <h1 className="mt-4 text-3xl font-bold">{data.author.full_name}</h1>
        <p className="mt-1 text-sm text-indigo-100">@{data.author.username} · Writing since {formatDate(data.author.created_at)}</p>
        <p className="mt-3 text-sm text-indigo-100">{data.author.published_count} published {data.author.published_count === 1 ? 'article' : 'articles'}</p>
      </header>
      <h2 className="mb-4 text-xl font-semibold">Published articles</h2>
      {!data.posts.length ? <p className="card p-6 text-center text-sm text-gray-500">This author has not published any articles yet.</p> :
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.posts.map((post) => <PostCard key={post.post_id} post={post} />)}</div>}
    </section>
  );
}
