import { useCallback, useEffect, useRef, useState } from 'react';

const COPIED_FEEDBACK_MS = 1500;

export const useCopyFeedback = () => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = useCallback((text: string) => {
    void navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(
          () => setCopied(false),
          COPIED_FEEDBACK_MS,
        );
      },
      () => setCopied(false),
    );
  }, []);
  return { copied, copy };
};
