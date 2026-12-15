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
              className: 'underline underline-offset-2',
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
            'my-2 overflow-x-auto rounded-md bg-code-background p-3 font-mono text-xs',
        },
        children,
      ),
    code: ({ className, children }: ComponentProps<'code'>) =>
      createElement(
        'code',
        {
          className:
            className ?? 'rounded bg-code-background px-1 font-mono text-xs',
        },
        children,
      ),
  },
};
