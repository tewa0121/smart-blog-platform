import { Link } from 'react-router-dom';
import useDocumentTitle from '../../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-extrabold text-indigo-600 dark:text-indigo-300">404</p>
      <h1 className="mt-3 text-2xl font-bold">We could not find that page</h1>
      <p className="muted mt-2">The link may be old, or the article may have been removed.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/home" className="btn-primary">Browse articles</Link>
        <Link to="/" className="btn-outline">Home</Link>
      </div>
    </div>
  );
}
