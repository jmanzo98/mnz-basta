import { AVATAR_BASE_PATH, getAvatarById } from '../../lib/avatars';
import { cn } from '../../lib/cn';

interface Props {
  avatarId?: string | null;
  size?: number;
  className?: string;
  /** Texto accesible; sin él la imagen es decorativa. */
  label?: string;
  /** `transparent` usa la versión sin fondo circular (podio, medallas). */
  variant?: 'circle' | 'transparent';
}

/** Avatar ilustrado (SVG estático en /avatars). */
export function Avatar({ avatarId, size = 40, className, label, variant = 'circle' }: Props) {
  const avatar = getAvatarById(avatarId);
  const file =
    variant === 'transparent' && avatar.archivoTransparente
      ? avatar.archivoTransparente
      : avatar.archivo;
  return (
    <img
      src={`${AVATAR_BASE_PATH}${file}`}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={size}
      height={size}
      decoding="async"
      draggable={false}
      className={cn('shrink-0 select-none rounded-full', className)}
      style={{ width: size, height: size }}
    />
  );
}
