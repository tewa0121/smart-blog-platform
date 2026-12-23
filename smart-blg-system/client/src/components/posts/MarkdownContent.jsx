import { useMemo } from 'react';
import { renderMarkdown } from '../../lib/markdown';

// Renders Markdown as formatted, sanitised HTML.
export default function MarkdownContent({ children, className = '' }) {
  const html = useMemo(() => renderMarkdown(children), [children]);
  return (
    <div
      className={`prose prose-lg max-w-none leading-8 dark:prose-invert prose-headings:scroll-mt-20 prose-a:no-underline hover:prose-a:underline ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
