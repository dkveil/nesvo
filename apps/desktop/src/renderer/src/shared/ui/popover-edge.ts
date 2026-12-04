import { createContext } from 'react';

export type PopoverEdge = 'start' | 'end';

export const popoverEdgeContext = createContext<PopoverEdge>('start');
