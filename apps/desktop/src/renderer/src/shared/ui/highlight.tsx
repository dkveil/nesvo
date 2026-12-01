import { Fragment } from 'react';

export type HighlightRange = { start: number; end: number };

type HighlightProps = {
  text: string;
  ranges: readonly HighlightRange[];
};

export function Highlight({ text, ranges }: HighlightProps) {
  return (
    <>
      {ranges.map(({ start, end }, index) => (
        <Fragment key={start}>
          {text.slice(ranges[index - 1]?.end ?? 0, start)}
          <mark
            data-slot="highlight"
            className="rounded-sm bg-accent text-warning-foreground"
          >
            {text.slice(start, end)}
          </mark>
        </Fragment>
      ))}
      {text.slice(ranges.at(-1)?.end ?? 0)}
    </>
  );
}
