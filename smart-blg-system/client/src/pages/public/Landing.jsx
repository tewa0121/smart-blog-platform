import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ThemeToggle from '../../components/common/ThemeToggle';
import api from '../../api/axios';
import PostCard from '../../components/posts/PostCard';

const features = [
  ['✍️', 'Write and publish', 'Create posts with images and categories, and save drafts before publishing.'],
  ['✅', 'Editorial review', 'Editors check grammar, then approve, reject with feedback, or publish.'],
  ['🛡️', 'Role-based access', 'Admin, Editor, Author, Contributor and Subscriber each get their own dashboard.'],
  ['💬', 'Comments', 'Readers join the discussion on every published post.'],
  ['🔔', 'Notifications', 'Get notified about reviews, approvals, new posts and comments.'],
  ['✍️', 'Writing assistant', 'Rule-based spelling and punctuation checks, summaries, keywords and title ideas while you write.'],
];

const steps = [
  ['1', 'Register', 'Create a free account in seconds.'],
  ['2', 'Write', 'Authors and contributors create posts.'],
  ['3', 'Review', 'Editors check and approve the content.'],
  ['4', 'Publish', 'Approved posts go live for everyone.'],
  ['5', 'Discuss', 'Readers comment and share ideas.'],
];

export default function Landing() {
  const [latest, setLatest] = useState([]);
  useEffect(() => {
    api.get('/posts', { params: { limit: 3 } }).then((response) => setLatest(response.data.posts)).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-gray-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Top bar */}
      <header className="border-b dark:border-slate-700">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <span className="text-xl font-bold text-indigo-600 dark:text-indigo-300">📝 Smart Blog System</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="btn-outline">Login</Link>
            <Link to="/register" className="btn-primary">Get Started</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-to-br from-indigo-50 via-white to-indigo-100 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-900/40">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center">
          <h1 className="text-4xl font-extrabold leading-tight text-gray-900 dark:text-white sm:text-5xl">
            A smart place to{' '}
            <span className="text-indigo-600 dark:text-indigo-300">write, review and share</span> knowledge
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600 dark:text-slate-300">
            Smart Blog System is a modern web platform where people create, manage, publish and share
            articles. Every post goes through a simple editorial workflow so readers always get
            clear, checked and trustworthy content.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="btn-primary !px-6 !py-3 text-base">Get Started</Link>
            <Link to="/login" className="btn-outline !px-6 !py-3 text-base">Login</Link>
          </div>
          <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">
            Just want to read?{' '}
            <Link to="/home" className="text-indigo-600 hover:underline dark:text-indigo-300">Browse published posts</Link>
          </p>
        </div>
      </section>

      {/* Latest published articles make the public homepage useful to readers */}
      {latest.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Fresh from the community</p><h2 className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">Latest stories</h2></div>
            <Link to="/home" className="text-sm font-semibold text-indigo-600 hover:underline">Explore all articles →</Link>
          </div>
          <div className="grid gap-6 md:grid-cols-3">{latest.map((post) => <PostCard key={post.post_id} post={post} />)}</div>
        </section>
      )}

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold text-gray-900 dark:text-white">What you can do</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([icon, title, text]) => (
            <div key={title} className="card p-6">
              <div className="text-3xl">{icon}</div>
              <h3 className="mt-3 text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-gray-50 dark:bg-slate-800/50">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-center text-3xl font-bold text-gray-900 dark:text-white">How it works</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map(([n, title, text]) => (
              <div key={n} className="card p-5 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 font-bold text-white">{n}</div>
                <h3 className="mt-3 font-semibold text-gray-900 dark:text-white">{title}</h3>
                <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Ready to start?</h2>
        <p className="mt-2 text-gray-600 dark:text-slate-300">Create your account and join the community today.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/register" className="btn-primary !px-6 !py-3 text-base">Get Started</Link>
          <Link to="/login" className="btn-outline !px-6 !py-3 text-base">Login</Link>
        </div>
      </section>

      <footer className="border-t py-6 text-center text-sm text-gray-500 dark:border-slate-700 dark:text-slate-400">
        © {new Date().getFullYear()} Smart Blog. Ideas worth sharing.
      </footer>
    </div>
  );
}