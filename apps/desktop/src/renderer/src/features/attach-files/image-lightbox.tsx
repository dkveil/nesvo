import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Figure, Image } from '@/shared/ui/figure';

type ImageLightboxProps = {
  image: { name: string; src: string; detail: string } | null;
  onClose: () => void;
};

export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  return (
    <Dialog open={!!image} onOpenChange={open => !open && onClose()}>
      <DialogContent placement="fullscreen">
        <DialogTitle visuallyHidden>{image?.name}</DialogTitle>
        <DialogDescription visuallyHidden>{image?.detail}</DialogDescription>
        {image && (
          <Figure
            className="min-h-0 flex-1 p-3"
            caption={<span className="block truncate pr-10">{image.name}</span>}
          >
            <Image
              src={image.src}
              alt={image.name}
              className="m-auto min-h-0"
            />
          </Figure>
        )}
      </DialogContent>
    </Dialog>
  );
}
