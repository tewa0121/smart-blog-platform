import React from 'react';

// Deliberately small, safe Markdown renderer. Raw HTML is never interpreted.
const inlinePattern = /(!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|(?<!!)\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`)/g;

function Inline({ text }) {
  const nodes = [];
  let last = 0;
  for (const match of text.matchAll(inlinePattern)) {
    const index = match.index;
    if (index > last) nodes.push(text.slice(last, index));
    if (match[3]) {
      nodes.push(<img key={index} src={match[3]} alt={match[2] || 'Article image'} loading="lazy" className="my-3 max-h-96 rounded-xl object-contain" />);
    } else if (match[5]) {
      nodes.push(<a key={index} href={match[5]} target="_blank" rel="noopener noreferrer" className="font-medium text-indigo-600 underline underline-offset-2 dark:text-indigo-300">{match[4]}</a>);
    } else if (match[6]) {
      nodes.push(<strong key={index}>{match[6]}</strong>);
    } else if (match[7]) {
      nodes.push(<em key={index}>{match[7]}</em>);
    } else if (match[8]) {
      nodes.push(<code key={index} className="rounded bg-gray-100 px-1.5 py-0.5 text-[0.9em] dark:bg-slate-700">{match[8]}</code>);
    }
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

export default function MarkdownContent({ content = '', className = '' }) {
  const lines = String(content).replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = [];
  let listType = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${blocks.length}`} className="mb-5 leading-8">{paragraph.join(' ')}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      const Tag = listType === 'ol' ? 'ol' : 'ul';
      blocks.push(<Tag key={`l-${blocks.length}`} className={`mb-5 space-y-2 pl-6 ${listType === 'ol' ? 'list-decimal' : 'list-disc'}`}>
        {list.map((item, i) => <li key={i}><Inline text={item} /></li>)}
      </Tag>);
      list = [];
      listType = null;
    }
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const bullet = line.match(/^[-*]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (!line) { flushParagraph(); flushList(); return; }
    if (heading) {
      flushParagraph(); flushList();
      const level = heading[1].length;
      const Tag = `h${level + 1}`;
      blocks.push(<Tag key={`h-${index}`} className={`mb-3 mt-7 font-bold tracking-tight ${level === 1 ? 'text-2xl' : level === 2 ? 'text-xl' : 'text-lg'}`}><Inline text={heading[2]} /></Tag>);
    } else if (bullet || numbered) {
      flushParagraph();
      const type = numbered ? 'ol' : 'ul';
      if (listType && listType !== type) flushList();
      listType = type;
      list.push((bullet || numbered)[1]);
    } else if (line.startsWith('> ')) {
      flushParagraph(); flushList();
      blocks.push(<blockquote key={`q-${index}`} className="my-5 border-l-4 border-indigo-300 pl-4 italic text-gray-600 dark:text-slate-300"><Inline text={line.slice(2)} /></blockquote>);
    } else if (line.startsWith('---')) {
      flushParagraph(); flushList();
      blocks.push(<hr key={`hr-${index}`} className="my-7 border-gray-200 dark:border-slate-700" />);
    } else {
      flushList();
      paragraph.push(line);
    }
  });
  flushParagraph(); flushList();

  return <div className={`article-content break-words ${className}`}>{blocks}</div>;
}
