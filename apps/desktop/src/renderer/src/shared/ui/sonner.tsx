import { Toaster as Sonner } from 'sonner';

export function Toaster({ id }: { id?: string }) {
  return (
    <Sonner
      id={id}
      position="bottom-center"
      offset={{ bottom: 'var(--toast-bottom-offset, 16px)' }}
      gap={8}
      closeButton={false}
      visibleToasts={3}
      style={{ fontFamily: 'inherit' }}
      toastOptions={{ unstyled: true }}
    />
  );
}
