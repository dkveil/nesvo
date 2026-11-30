import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { cn } from '@/shared/lib/cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

type ResizeOffset = { x: number; y: number };

type ResizeEdge = 'left' | 'right';

type ResizeHandleProps = Omit<
  ComponentProps<'div'>,
  'role' | 'aria-label' | 'onResize'
> & {
  label: string;
  hint?: string;
  onResizeStart?: () => void;
  onResize: (offset: ResizeOffset) => void;
  onResizeEnd?: () => void;
  onStep?: (direction: ResizeOffset) => void;
  edge?: ResizeEdge;
};

const ARROW_DIRECTIONS: Record<string, ResizeOffset> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const edgeClasses: Record<ResizeEdge, string> = {
  left: '-left-1',
  right: '-right-1',
};

export function ResizeHandle({
  label,
  hint,
  edge = 'left',
  onResizeStart,
  onResize,
  onResizeEnd,
  onStep,
  onPointerDown,
  onKeyDown,
  className,
  ...props
}: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const stopDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDrag.current?.(), []);
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(event);
    if (event.defaultPrevented || event.button !== 0) return;
    event.preventDefault();
    stopDrag.current?.();
    const handle = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    handle.setPointerCapture(event.pointerId);
    const move = (next: globalThis.PointerEvent) =>
      onResize({ x: next.clientX - start.x, y: next.clientY - start.y });
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
      handle.removeEventListener('lostpointercapture', stop);
      document.body.style.removeProperty('cursor');
      stopDrag.current = null;
      setDragging(false);
      onResizeEnd?.();
    };
    stopDrag.current = stop;
    document.body.style.cursor = 'col-resize';
    setDragging(true);
    setHintOpen(false);
    onResizeStart?.();
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
    handle.addEventListener('lostpointercapture', stop);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !onStep) return;
    const direction = ARROW_DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    onStep(direction);
  };
  const handle = (
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      tabIndex={0}
      data-slot="resize-handle"
      onPointerDown={startDrag}
      onKeyDown={handleKeyDown}
      className={cn(
        'group absolute inset-y-0 z-20 w-2 cursor-col-resize touch-none outline-none',
        edgeClasses[edge],
        className,
      )}
      {...props}
    >
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors duration-fast ease-out group-hover:bg-ring/60 group-focus-visible:bg-ring group-active:bg-ring group-data-preview-focus:bg-ring group-data-preview-hover:bg-ring/60" />
    </div>
  );
  if (!hint) return handle;
  return (
    <Tooltip open={hintOpen && !dragging} onOpenChange={setHintOpen}>
      <TooltipTrigger asChild>{handle}</TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

export type { ResizeOffset };
