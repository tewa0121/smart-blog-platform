import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import PostCard from '../../components/posts/PostCard';
import Pagination from '../../components/common/Pagination';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { GridSkeleton } from '../../components/common/Skeleton';

export default function Feed() {
  useDocumentTitle('My feed');
  const [page, setPage] = useState(1);
  const feed = useApi(() => api.get('/posts/feed', { params: { page, limit: 9 } }), [page]);

  return (
    <div>
      <h1 className="text-2xl font-bold">My feed</h1>
      {feed.data && (
        <p className="muted mb-5 mt-1 text-sm">
          {feed.data.personalized
            ? <>Articles from the authors and topics you follow. <Link to="/dashboard/following" className="text-indigo-600 hover:underline dark:text-indigo-300">Manage</Link></>
            : <>You do not follow anyone yet, so here are the latest articles. Open an article and press <b>Follow</b> on its author or topic to personalise this page.</>}
        </p>
      )}
      {feed.error ? <ErrorState message={feed.error} onRetry={feed.reload} /> : feed.loading ? <GridSkeleton n={6} /> :
        feed.data.posts.length === 0 ? (
          <EmptyState icon="📰" title="Nothing new yet" text="The people you follow have not published anything yet." action={{ to: '/home', label: 'Browse articles' }} />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{feed.data.posts.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
        )}
      <Pagination page={page} pages={feed.data?.pages || 1} onChange={setPage} />
    </div>
  );
}
