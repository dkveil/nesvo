import Markdown from 'react-markdown';
import { markdownOptions } from './markdown-options';

export function AgentMarkdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed [&_h1]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown {...markdownOptions}>{text}</Markdown>
    </div>
  );
}
