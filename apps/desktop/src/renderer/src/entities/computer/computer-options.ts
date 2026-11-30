import type { Computer } from '@nesvo/contracts';
import type { SelectOption } from '@/shared/ui/select-field';

export const isComputerOffline = (computer: Pick<Computer, 'status'>) =>
  computer.status === 'disconnected' || computer.status === 'error';

export const computerOptions = (
  computers: readonly Pick<Computer, 'id' | 'name' | 'status'>[],
): SelectOption[] =>
  computers.map(computer => ({
    value: computer.id,
    label: isComputerOffline(computer)
      ? computer.name + ' \u00b7 Offline'
      : computer.name,
  }));
