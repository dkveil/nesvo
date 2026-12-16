import { createElement, type ComponentProps, type MouseEvent } from 'react';
import type { Options } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const SAFE_PROTOCOL = /^(https?:|mailto:)/i;

export const safeUrl = (url: string, key: string) => {
  if (key !== 'href') return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('#')) return trimmed;
  return SAFE_PROTOCOL.test(trimmed) ? trimmed : '';
};

const openExternal = (
  event: MouseEvent<HTMLAnchorElement>,
  href: string | undefined,
) => {
  event.preventDefault();
  if (href && /^https?:/i.test(href))
    void globalThis.window?.nesvoNext?.links.open(href);
};

export const markdownOptions: Options = {
  remarkPlugins: [remarkGfm],
  skipHtml: true,
  urlTransform: (url, key) => safeUrl(url, key),
  components: {
    a: ({ href, children }: ComponentProps<'a'>) =>
      href
        ? createElement(
            'a',
            {
              href,
              rel: 'noreferrer noopener',
              className:
                'focus-ring rounded-sm text-foreground underline decoration-current/40 underline-offset-2 transition-colors duration-fast ease-out hover:decoration-current',
              onClick: (event: MouseEvent<HTMLAnchorElement>) =>
                openExternal(event, href),
            },
            children,
          )
        : createElement('span', null, children),
    img: ({ alt }: ComponentProps<'img'>) =>
      createElement(
        'span',
        { className: 'text-muted-foreground', 'data-blocked-image': '' },
        `[image: ${alt || 'image'}]`,
      ),
    pre: ({ children }: ComponentProps<'pre'>) =>
      createElement(
        'pre',
        {
          className:
            'overflow-x-auto rounded-surface border bg-code-background px-3 py-2 font-mono text-xs leading-5',
        },
        children,
      ),
    code: ({ className, children }: ComponentProps<'code'>) =>
      createElement(
        'code',
        {
          className:
            className ??
            'rounded-sm bg-code-background px-1 font-mono text-2xs',
        },
        children,
      ),
  },
};
