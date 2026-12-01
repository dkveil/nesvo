import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Text } from '@/shared/ui/text';
import { InlineCode } from '@/shared/ui/inline-code';
import { Blockquote } from '@/shared/ui/blockquote';
import {
  createContext,
  isValidElement,
  memo,
  useContext,
  useDeferredValue,
  useMemo,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';
import Markdown, {
  defaultUrlTransform,
  type Components,
  type ExtraProps,
  type Options,
} from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { InlineFileCode, MessageLink } from './message-links';
import { MessageLinkContext } from './message-link-context';
import { fileTarget } from './message-link-target';
import type { MessageAttachment } from '@nesvo/contracts';
import { Checkbox } from '@/shared/ui/checkbox';
import { CodeBlock } from '@/shared/ui/code-block';
import { Image } from '@/shared/ui/figure';
import { Heading } from '@/shared/ui/heading';
import { List, ListItem } from '@/shared/ui/list';
import { Separator } from '@/shared/ui/separator';
import {
  attachmentIndexOf,
  hasPlacedAttachments,
  withAttachmentMarkers,
} from './attachment-markers';

const HIGHLIGHT_LIMIT_CHARACTERS = 20_000;

type InlineAttachmentRenderer = (index: number) => ReactNode;

const InlineAttachmentContext = createContext<InlineAttachmentRenderer | null>(
  null,
);

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { className?: unknown; href?: string };
  children?: HastNode[];
};

const textOf = (node: HastNode): string =>
  node.value ?? (node.children ? node.children.map(textOf).join('') : '');

const markLargeCodeAsPlain = () => (tree: HastNode) => {
  const visit = (node: HastNode, parent?: HastNode) => {
    if (
      node.tagName === 'code' &&
      parent?.tagName === 'pre' &&
      textOf(node).length > HIGHLIGHT_LIMIT_CHARACTERS
    ) {
      const className = node.properties?.className;
      node.properties = {
        ...node.properties,
        className: [
          ...(Array.isArray(className) ? className : []),
          'no-highlight',
        ],
      };
      return;
    }
    node.children?.forEach(child => visit(child, node));
  };
  visit(tree);
};

const remarkPlugins: Options['remarkPlugins'] = [remarkGfm];
const linkBareUrls = () => (tree: HastNode) => {
  const visit = (node: HastNode) => {
    if (!node.children || ['a', 'pre', 'code'].includes(node.tagName ?? ''))
      return;
    node.children = node.children.flatMap(child => {
      if (child.type !== 'text' || !child.value) {
        visit(child);
        return [child];
      }
      const nodes: HastNode[] = [];
      let start = 0;
      for (const match of child.value.matchAll(
        /(?:https?:\/\/|nesvo:\/\/)[^\s<>"'’]+/gi,
      )) {
        const index = match.index;
        if (index > 0 && /[\w@]/.test(child.value[index - 1]!)) continue;
        let href = match[0].replace(/[.,!?;:]+$/, '');
        while (
          href.endsWith(')') &&
          href.split(')').length > href.split('(').length
        )
          href = href.slice(0, -1);
        if (!URL.canParse(href)) continue;
        nodes.push({ type: 'text', value: child.value.slice(start, index) });
        nodes.push({
          type: 'element',
          tagName: 'a',
          properties: { href },
          children: [{ type: 'text', value: href }],
        });
        start = index + href.length;
      }
      return start
        ? [...nodes, { type: 'text', value: child.value.slice(start) }]
        : [child];
    });
  };
  visit(tree);
};

const tightenInlinePunctuation = (directory: string) => (tree: HastNode) => {
  const visit = (node: HastNode) => {
    if (!node.children || ['a', 'pre', 'code'].includes(node.tagName ?? ''))
      return;
    for (let index = 1; index < node.children.length; index++) {
      const child = node.children[index]!;
      const previous = node.children[index - 1]!;
      if (
        child.type === 'text' &&
        child.value &&
        (previous.tagName === 'a' ||
          (previous.tagName === 'code' &&
            fileTarget(textOf(previous), directory)))
      ) {
        child.value = child.value.replace(/^[ \t\u00a0]+(?=[,.:;!?)\]])/, '');
      }
    }
    node.children.forEach(visit);
  };
  visit(tree);
};

const rehypePlugins: Options['rehypePlugins'] = [
  markLargeCodeAsPlain,
  linkBareUrls,
  [rehypeHighlight, { detect: false }],
];

const githubRehypePlugins: Options['rehypePlugins'] = [
  rehypeRaw,
  [
    rehypeSanitize,
    {
      ...defaultSchema,
      tagNames: defaultSchema.tagNames?.filter(
        tag => tag !== 'picture' && tag !== 'source',
      ),
      protocols: { ...defaultSchema.protocols, href: ['http', 'https'] },
      strip: ['script', 'style', 'iframe'],
    },
  ],
  ...rehypePlugins,
];

const languageOf = (className: unknown) =>
  typeof className === 'string'
    ? (/(?:^|\s)language-(\S+)/.exec(className)?.[1] ?? '')
    : '';

const externalUrl = (href: string | undefined) => {
  if (!href) return null;
  try {
    const url = new URL(href);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.href
      : null;
  } catch {
    return null;
  }
};

function MarkdownCode({ children, node }: ComponentProps<'pre'> & ExtraProps) {
  const code = isValidElement<ComponentProps<'code'>>(children)
    ? children.props
    : { className: undefined, children };
  return (
    <CodeBlock
      code={node ? textOf(node).replace(/\n$/, '') : ''}
      language={languageOf(code.className)}
      wrapToggle
    >
      {code.children}
    </CodeBlock>
  );
}

function MarkdownLink({ href, children }: ComponentProps<'a'> & ExtraProps) {
  const renderAttachment = useContext(InlineAttachmentContext);
  const attachmentIndex = attachmentIndexOf(href);
  if (renderAttachment && attachmentIndex != null)
    return renderAttachment(attachmentIndex);
  return <MessageLink href={href}>{children}</MessageLink>;
}

const columnAlignments = ['left', 'center', 'right'] as const;

const columnAlign = (style: CSSProperties | undefined) =>
  columnAlignments.find(align => align === style?.textAlign);

const components: Components = {
  h1: ({ children }) => (
    <Heading as="h1" level="page">
      {children}
    </Heading>
  ),
  h2: ({ children }) => (
    <Heading as="h2" level="page">
      {children}
    </Heading>
  ),
  h3: ({ children }) => <Heading as="h3">{children}</Heading>,
  h4: ({ children }) => <Heading as="h3">{children}</Heading>,
  p: ({ children }) => <p className="whitespace-pre-wrap">{children}</p>,
  strong: ({ children }) => (
    <Text as="strong" weight="semibold">
      {children}
    </Text>
  ),
  ul: ({ children, className }) => (
    <List
      markers={!className?.includes('contains-task-list')}
      className="space-y-1"
    >
      {children}
    </List>
  ),
  ol: ({ children, start }) => (
    <List ordered markers start={start} className="space-y-1">
      {children}
    </List>
  ),
  li: ({ children }) => <ListItem className="space-y-1">{children}</ListItem>,
  input: ({ type, checked }) =>
    type === 'checkbox' ? (
      <Checkbox
        checked={!!checked}
        aria-readonly
        tabIndex={-1}
        className="pointer-events-none mr-2 inline-grid"
      />
    ) : null,
  blockquote: ({ children }) => <Blockquote>{children}</Blockquote>,
  hr: () => <Separator />,
  code: ({ children, className }) => (
    <InlineFileCode candidate={typeof children === 'string' ? children : ''}>
      <InlineCode className={className}>{children}</InlineCode>
    </InlineFileCode>
  ),
  pre: MarkdownCode,
  a: MarkdownLink,
  img: ({ src, alt }) => {
    const source = typeof src === 'string' ? src : '';
    if (source.startsWith('data:image/'))
      return <Image src={source} alt={alt ?? ''} />;
    return (
      <MarkdownLink href={source}>
        {alt || externalUrl(source) || 'image'}
      </MarkdownLink>
    );
  },
  table: ({ children }) => <Table framed>{children}</Table>,
  thead: ({ children }) => <TableHeader>{children}</TableHeader>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ children, style }) => (
    <TableHead align={columnAlign(style)}>{children}</TableHead>
  ),
  td: ({ children, style }) => (
    <TableCell align={columnAlign(style)}>{children}</TableCell>
  ),
};

export const MessageBody = memo(function MessageBody({
  body,
  className,
  attachments,
  renderAttachment,
  streaming = false,
  githubPullRequestUrl,
}: {
  body: string;
  className?: string;
  attachments?: readonly MessageAttachment[];
  renderAttachment?: (attachment: MessageAttachment) => ReactNode;
  streaming?: boolean;
  githubPullRequestUrl?: string;
}) {
  const linkContext = useContext(MessageLinkContext);
  const directory = githubPullRequestUrl ? undefined : linkContext?.directory;
  const plugins = useMemo<Options['rehypePlugins']>(
    () =>
      githubPullRequestUrl
        ? githubRehypePlugins
        : directory
          ? [...rehypePlugins, [tightenInlinePunctuation, directory]]
          : rehypePlugins,
    [directory, githubPullRequestUrl],
  );
  const readyForMarkdown = useDeferredValue(!streaming);
  const inline = !!renderAttachment && hasPlacedAttachments(attachments);
  const markdown =
    inline && attachments ? withAttachmentMarkers(body, attachments) : body;
  const renderIndex = useMemo<InlineAttachmentRenderer | null>(
    () =>
      inline && attachments && renderAttachment
        ? index => {
            const attachment = attachments[index];
            return attachment ? renderAttachment(attachment) : null;
          }
        : null,
    [inline, attachments, renderAttachment],
  );
  return (
    <Text as="div" breakAnywhere className={className}>
      <div className="min-w-0 space-y-3">
        {streaming || !readyForMarkdown ? (
          <p className="whitespace-pre-wrap">{body}</p>
        ) : (
          <InlineAttachmentContext.Provider value={renderIndex}>
            <MessageLinkContext.Provider
              value={githubPullRequestUrl ? null : linkContext}
            >
              <Markdown
                remarkPlugins={remarkPlugins}
                rehypePlugins={plugins}
                components={components}
                urlTransform={(url, key, node) => {
                  if (node.tagName !== 'a' || key !== 'href')
                    return defaultUrlTransform(url);
                  if (!githubPullRequestUrl) return url;
                  if (!url || !URL.canParse(url, githubPullRequestUrl))
                    return '';
                  return (
                    externalUrl(new URL(url, githubPullRequestUrl).href) ?? ''
                  );
                }}
              >
                {markdown}
              </Markdown>
            </MessageLinkContext.Provider>
          </InlineAttachmentContext.Provider>
        )}
      </div>
    </Text>
  );
});
