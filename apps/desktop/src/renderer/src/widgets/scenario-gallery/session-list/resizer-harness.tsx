import { useState } from 'react';
import { SidebarResizer } from '@/pages/workspace/shell/sidebar-resizer';

export const ResizerHarness = () => {
  const [width, setWidth] = useState(256);
  return (
    <div className="flex h-full">
      <div style={{ width }} className="shrink-0" />
      <SidebarResizer width={width} onResize={setWidth} />
    </div>
  );
};
