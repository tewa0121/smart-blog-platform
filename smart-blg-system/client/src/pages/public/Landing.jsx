import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useApi from '../../hooks/useApi';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import ThemeToggle from '../../components/common/ThemeToggle';
import PostCard from '../../components/posts/PostCard';
import Footer from '../../components/common/Footer';

const reasons = [
  ['✅', 'Checked before it is published', 'Every article is read by an editor. If something is wrong, the author gets clear feedback and fixes it.'],
  ['🔔', 'Follow what you like', 'Follow authors and topics. You hear about new articles only from the people you care about.'],
  ['🇪🇹', 'English and አማርኛ', 'Read and write in both languages, with a writing assistant that understands Ethiopic punctuation.'],
  ['💬', 'Real discussion', 'Reply to comments, edit your own, and talk with the author.'],
];

const steps = [
  ['1', 'Read', 'Browse articles by topic, or search.'],
  ['2', 'Follow', 'Follow authors and categories to build your own feed.'],
  ['3', 'Write', 'Ask to become a writer and submit your first article.'],
  ['4', 'Get published', 'Editors review it, you fix what they point out, and it goes live.'],
];

export default function Landing() {
  useDocumentTitle();
  const latest = useApi(() => api.get('/posts', { params: { limit: 3 } }), []);
  const stats = useApi(() => api.get('/categories'), [], { initial: [] });
  const total = latest.data?.total;

  return (
    <div className="min-h-screen bg-white text-gray-800 dark:bg-slate-900 dark:text-slate-100">
      <header className="border-b dark:border-slate-700">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <span className="text-xl font-bold text-indigo-600 dark:text-indigo-300">📝 Smart Blog</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/home" className="btn-ghost hidden sm:inline-flex">Articles</Link>
            <Link to="/login" className="btn-outline">Log in</Link>
            <Link to="/register" className="btn-primary">Join free</Link>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-br from-indigo-50 via-white to-indigo-100 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-900/40">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:py-20">
          <h1 className="text-4xl font-extrabold leading-tight text-gray-900 dark:text-white sm:text-5xl">
            Articles worth reading,<br />
            <span className="text-indigo-600 dark:text-indigo-300">written by people like you</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600 dark:text-slate-300">
            Smart Blog is a community publication. Authors write, editors check, and you read
            clear, trustworthy articles on education, technology, health, business and news.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/home" className="btn-primary !px-6 !py-3 text-base">Start reading</Link>
            <Link to="/register" className="btn-outline !px-6 !py-3 text-base">Write for us</Link>
          </div>
          {total > 0 && <p className="muted mt-5 text-sm">{total} published articles · {stats.data.length} topics</p>}
        </div>
      </section>

      {latest.data?.posts?.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-2xl font-bold">Latest articles</h2>
            <Link to="/home" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-300">See all →</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{latest.data.posts.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
        </section>
      )}

      <section className="bg-gray-50 dark:bg-slate-800/50">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-2xl font-bold">Why readers stay</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {reasons.map(([icon, title, text]) => (
              <div key={title} className="card p-5">
                <div className="text-3xl" aria-hidden="true">{icon}</div>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="muted mt-1 text-sm">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-center text-2xl font-bold">From reader to writer</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([n, title, text]) => (
            <div key={n} className="card p-5 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">{n}</div>
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="muted mt-1 text-sm">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link to="/register" className="btn-primary !px-6 !py-3 text-base">Create your free account</Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
