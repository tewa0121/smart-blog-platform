import { describe, it, expect } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('formats headings, bold and lists', () => {
    const html = renderMarkdown('## Title\n\n**bold** and\n\n- a\n- b');
    expect(html).toContain('<h2');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<li>a</li>');
  });

  it('removes scripts and event handlers', () => {
    const html = renderMarkdown('<script>alert(1)</script><img src=x onerror="alert(2)"> hi');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
  });

  it('blocks javascript: links', () => {
    const html = renderMarkdown('[click](javascript:alert(1))');
    expect(html).not.toContain('javascript:');
  });

  it('opens links safely in a new tab', () => {
    const html = renderMarkdown('[site](https://example.com)');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it('renders Amharic text', () => {
    expect(renderMarkdown('## ርዕስ\n\nሰላም **ዓለም**።')).toContain('<strong>ዓለም</strong>');
  });
});
