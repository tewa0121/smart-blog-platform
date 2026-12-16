export default function Footer() {
  return (
    <footer className="mt-12 border-t border-gray-200 bg-white py-8 text-center text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
      <p>© {new Date().getFullYear()} Smart Blog. Ideas worth sharing.</p>
      <p className="mt-1 text-xs">Thoughtful stories. Trusted voices. Better conversations.</p>
    </footer>
  );
}
