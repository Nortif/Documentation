import { ImageZoom } from 'fumadocs-ui/components/image-zoom';
import type { ReactNode } from 'react';
import sizes from '@/public/images/docs/sizes.json';

/**
 * A diagram or illustration from the Documentation design file, in the light and the dark version
 * (public/images/docs/<name>.light.webp and .dark.webp, sizes in sizes.json). A click shows it full size.
 * The images carry no words but product and protocol names and the hardware's own markings; numbered markers
 * are explained by a <Legend> in the page's language.
 */
export function Figure({ name, alt, children }: { name: keyof typeof sizes; alt: string; children?: ReactNode }) {
  const [width, height] = sizes[name];
  return (
    <figure className="nt-figure">
      {(['light', 'dark'] as const).map((theme) => (
        <span key={theme} className={theme === 'light' ? 'nt-light-only' : 'nt-dark-only'}>
          <ImageZoom src={`/images/docs/${name}.${theme}.webp`} alt={alt} width={width} height={height} />
        </span>
      ))}
      {children ? <figcaption>{children}</figcaption> : null}
    </figure>
  );
}

/** The key of a figure's numbered markers: wrap an ordered Markdown list; its numbers look like the markers. */
export function Legend({ children }: { children: ReactNode }) {
  return <div className="nt-legend">{children}</div>;
}
