import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-12 border-t bg-white py-8 text-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
        <p className="muted">© {new Date().getFullYear()} Smart Blog. Written by people, checked by editors.</p>
        <nav className="flex gap-4">
          <Link to="/home" className="hover:text-indigo-600">Articles</Link>
          <Link to="/register" className="hover:text-indigo-600">Join</Link>
          <a href="/sitemap.xml" className="hover:text-indigo-600">Sitemap</a>
        </nav>
      </div>
    </footer>
  );
}
