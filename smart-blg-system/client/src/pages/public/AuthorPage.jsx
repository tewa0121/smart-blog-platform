import { useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import Loader from '../../components/common/Loader';
import PostCard from '../../components/posts/PostCard';
import Pagination from '../../components/common/Pagination';
import FollowButton from '../../components/posts/FollowButton';
import { initials } from '../../components/common/Avatar';
import { formatDate } from '../../utils/helpers';

export default function AuthorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const profile = useApi(() => api.get(`/users/${id}/public`), [id, user?.user_id]);
  const posts = useApi(() => api.get('/posts', { params: { author: id, page, limit: 9 } }), [id, page]);
  const a = profile.data;
  useDocumentTitle(a?.full_name, a?.bio || undefined);

  if (profile.error) return <ErrorState message={profile.error} onRetry={profile.reload} />;
  if (!a) return <Loader />;

  return (
    <div>
      <header className="card mb-8 flex flex-wrap items-center gap-5 p-6">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-600 text-2xl font-semibold text-white" aria-hidden="true">{initials(a.full_name)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{a.full_name}</h1>
          <p className="muted text-sm">@{a.username} · {a.role} · joined {formatDate(a.created_at)}</p>
          {a.bio && <p className="mt-2">{a.bio}</p>}
          <p className="muted mt-2 text-sm"><b className="text-gray-800 dark:text-slate-100">{a.post_count}</b> articles · <b className="text-gray-800 dark:text-slate-100">{a.follower_count}</b> followers</p>
        </div>
        {user?.user_id !== a.user_id && <FollowButton type="author" id={a.user_id} initial={a.following} label={`posts by ${a.full_name}`} />}
      </header>

      {posts.error ? <ErrorState message={posts.error} onRetry={posts.reload} /> : posts.loading ? <Loader /> :
        posts.data.posts.length === 0 ? <EmptyState icon="✍️" title="No articles yet" /> : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{posts.data.posts.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
        )}
      <Pagination page={page} pages={posts.data?.pages || 1} onChange={setPage} />
    </div>
  );
}
