import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { API_URL } from '../api/axios';

marked.setOptions({ gfm: true, breaks: true });

// Links open in a new tab and cannot reach back into this page.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.getAttribute('href')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer nofollow');
  }
  if (node.tagName === 'IMG') node.setAttribute('loading', 'lazy');
});

const ALLOWED_URI = /^(?:https?:|mailto:|\/(?!\/)|#)/i;

// Markdown -> safe HTML. Anything dangerous (scripts, event handlers, javascript: links) is removed.
export function renderMarkdown(md = '') {
  const html = DOMPurify.sanitize(marked.parse(String(md)), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe'],
    ALLOWED_URI_REGEXP: ALLOWED_URI,
  });
  // images uploaded to this site are stored as /uploads/... on the API address
  return API_URL ? html.replace(/(src=")\/uploads\//g, `$1${API_URL}/uploads/`) : html;
}
