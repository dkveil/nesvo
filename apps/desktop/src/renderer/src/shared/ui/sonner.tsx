import { Toaster as Sonner } from 'sonner';

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      offset={16}
      gap={8}
      closeButton={false}
      visibleToasts={3}
      toastOptions={{ unstyled: true }}
    />
  );
}
