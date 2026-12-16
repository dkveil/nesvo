import { isValidElement, type ComponentProps } from 'react';
import Markdown, { type Components, type ExtraProps } from 'react-markdown';
import { CodeBlock } from '@/shared/ui/code-block';
import { Text } from '@/shared/ui/text';
import { markdownOptions } from './markdown-options';

type HastNode = { type: string; value?: string; children?: HastNode[] };

const textOf = (node: HastNode): string =>
  node.type === 'text'
    ? (node.value ?? '')
    : (node.children ?? []).map(textOf).join('');

const languageOf = (className: unknown) =>
  typeof className === 'string'
    ? (/(?:^|\s)language-(\S+)/.exec(className)?.[1] ?? '')
    : '';

function MarkdownCode({ children, node }: ComponentProps<'pre'> & ExtraProps) {
  const code = isValidElement<ComponentProps<'code'>>(children)
    ? children.props
    : { className: undefined };
  return (
    <CodeBlock
      code={node ? textOf(node).replace(/\n$/, '') : ''}
      language={languageOf(code.className)}
      wrapToggle
    >
      {children}
    </CodeBlock>
  );
}

const components: Components = {
  ...markdownOptions.components,
  pre: MarkdownCode,
};

export function AgentMarkdown({ text }: { text: string }) {
  return (
    <Text
      as="div"
      size="ui"
      relaxed
      breakAnywhere
      className="min-w-0 space-y-3 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_h1]:text-title [&_h1]:font-semibold [&_h2]:text-title [&_h2]:font-semibold [&_h3]:font-medium [&_h4]:font-medium [&_hr]:border-border [&_li]:space-y-1 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ol]:marker:text-muted-foreground [&_p]:whitespace-pre-wrap [&_strong]:font-semibold [&_table]:w-full [&_table]:text-xs [&_td]:border-t [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-medium [&_th]:text-muted-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ul]:marker:text-muted-foreground"
    >
      <Markdown {...markdownOptions} components={components}>
        {text}
      </Markdown>
    </Text>
  );
}
