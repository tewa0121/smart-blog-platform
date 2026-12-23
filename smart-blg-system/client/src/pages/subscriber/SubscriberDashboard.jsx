import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useAuth from '../../hooks/useAuth';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import StatCard from '../../components/common/StatCard';
import PostCard from '../../components/posts/PostCard';
import EmailBanner from '../../components/common/EmailBanner';

export default function SubscriberDashboard() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const comments = useApi(() => api.get('/comments/mine'), []);
  const unread = useApi(() => api.get('/notifications/unread-count'), []);
  const feed = useApi(() => api.get('/posts/feed', { params: { limit: 3 } }), []);

  return (
    <div className="space-y-6">
      <EmailBanner />
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Welcome, {user.full_name} 👋</h1>
        <p className="muted mt-1">Read, follow your favourite authors and join the discussion.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/home" className="btn-primary">Browse articles</Link>
          <Link to="/dashboard/feed" className="btn-outline">My feed</Link>
          <Link to="/dashboard/become-writer" className="btn-outline">✍️ Become a writer</Link>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="My comments" value={comments.data?.length ?? '…'} color="text-blue-600 dark:text-blue-400" />
        <StatCard label="Unread notifications" value={unread.data?.count ?? '…'} color="text-red-600" />
      </div>
      {feed.data?.posts?.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-lg font-semibold">{feed.data.personalized ? 'From people you follow' : 'Latest articles'}</h2>
            <Link to="/dashboard/feed" className="text-sm text-indigo-600 hover:underline dark:text-indigo-300">See more →</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{feed.data.posts.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
        </section>
      )}
    </div>
  );
}
