import { useEffect } from 'react';

function setMeta(name, content, property = false) {
  const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
  let node = document.head.querySelector(selector);
  if (!content) {
    if (node) node.remove();
    return;
  }
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(property ? 'property' : 'name', name);
    document.head.appendChild(node);
  }
  node.setAttribute('content', content);
}

export default function Seo({ title, description, image, type = 'website' }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | Smart Blog` : 'Smart Blog — Ideas worth sharing';
    document.title = fullTitle;
    setMeta('description', description || 'Thoughtful stories, trusted voices and better conversations.');
    setMeta('og:title', fullTitle, true);
    setMeta('og:description', description || 'Thoughtful stories, trusted voices and better conversations.', true);
    setMeta('og:type', type, true);
    setMeta('og:url', window.location.href, true);
    setMeta('og:image', image, true);
    setMeta('twitter:card', image ? 'summary_large_image' : 'summary');
    setMeta('twitter:title', fullTitle);
    setMeta('twitter:description', description || 'Thoughtful stories, trusted voices and better conversations.');
  }, [title, description, image, type]);
  return null;
}
