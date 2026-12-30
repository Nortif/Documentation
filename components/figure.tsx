import { ImageZoom } from 'fumadocs-ui/components/image-zoom';
import type { ReactNode } from 'react';
import shots from '@/public/images/control/sizes.json';
import programShots from '@/public/images/bridge/programs/sizes.json';
import bridgeShots from '@/public/images/bridge/sizes.json';
import haShots from '@/public/images/home-assistant/sizes.json';
import nodeRedShots from '@/public/images/node-red/sizes.json';
import streamDeckShots from '@/public/images/stream-deck/sizes.json';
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

/**
 * A row of Drive display screens (public/images/docs/screen-<id>.light.webp and .dark.webp, 480 × 320 at 2x),
 * from the Drive wireframes. Wrap <Screen>s in <Screens>; they wrap to the page width. A click shows one full size.
 */
export function Screens({ children }: { children: ReactNode }) {
  return <div className="nt-screens">{children}</div>;
}

/** One Drive screen; the caption, in the page's language, is also its alternative text. */
export function Screen({ name, caption }: { name: keyof typeof sizes; caption: string }) {
  const [width, height] = sizes[name];
  return (
    <figure className="nt-screen">
      {(['light', 'dark'] as const).map((theme) => (
        <span key={theme} className={theme === 'light' ? 'nt-light-only' : 'nt-dark-only'}>
          <ImageZoom src={`/images/docs/${name}.${theme}.webp`} alt={caption} width={width} height={height} />
        </span>
      ))}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/**
 * A screenshot of Nortif Control (public/images/control/<name>.light.webp and .dark.webp, 1.5x), where the name ends in
 * the page's language: "antenna.es". Numbered markers on it are explained by a <Legend>. A click shows it full size.
 */
export function Shot({ name, alt, children }: { name: keyof typeof shots; alt: string; children?: ReactNode }) {
  const [width, height] = shots[name];
  return (
    <figure className="nt-figure nt-shot" style={{ maxWidth: width }}>
      {(['light', 'dark'] as const).map((theme) => (
        <span key={theme} className={theme === 'light' ? 'nt-light-only' : 'nt-dark-only'}>
          <ImageZoom src={`/images/control/${name}.${theme}.webp`} alt={alt} width={width} height={height} />
        </span>
      ))}
      {children ? <figcaption>{children}</figcaption> : null}
    </figure>
  );
}

/**
 * A screenshot of Nortif Station Bridge (public/images/bridge/<name>.light.webp and .dark.webp, 1.5x, placeholder
 * data from a test Nortif Control), where the name ends in the page's language: "bridge-overview.es".
 */
export function BridgeShot({ name, alt }: { name: keyof typeof bridgeShots; alt: string }) {
  const [width, height] = bridgeShots[name];
  return (
    <figure className="nt-figure nt-shot" style={{ maxWidth: width }}>
      {(['light', 'dark'] as const).map((theme) => (
        <span key={theme} className={theme === 'light' ? 'nt-light-only' : 'nt-dark-only'}>
          <ImageZoom src={`/images/bridge/${name}.${theme}.webp`} alt={alt} width={width} height={height} />
        </span>
      ))}
    </figure>
  );
}

/**
 * A window of another program set up for the Station Bridge (public/images/bridge/programs/<name>.webp), as it looks:
 * one image for every language, since those programs are in English, with placeholder data (N0CALL, a test station).
 */
export function ProgramShot({ name, alt }: { name: keyof typeof programShots; alt: string }) {
  const [width, height] = programShots[name];
  return (
    <figure className="nt-figure nt-shot" style={{ maxWidth: width }}>
      <ImageZoom src={`/images/bridge/programs/${name}.webp`} alt={alt} width={width} height={height} />
    </figure>
  );
}

/**
 * A screenshot of the Nortif nodes in Node-RED (public/images/node-red/<name>.webp, 1.5x, placeholder data from a test
 * Nortif Control: station Home, N0CALL, Drive Tower). Node-RED has one look, so there is no dark version; the name ends
 * in the page's language ("rotate.es") except for pictures without Nortif texts ("dashboard").
 */
export function NodeRedShot({ name, alt }: { name: keyof typeof nodeRedShots; alt: string }) {
  const [width, height] = nodeRedShots[name];
  return (
    <figure className="nt-figure nt-shot" style={{ maxWidth: width }}>
      <ImageZoom src={`/images/node-red/${name}.webp`} alt={alt} width={width} height={height} />
    </figure>
  );
}

/**
 * A screenshot of the Antenna Rotator plugin in the Stream Deck app (public/images/stream-deck/<name>.webp, 1.5x,
 * dark as Stream Deck is, placeholder data from a test Nortif Control: station Home, N0CALL, Drive Tower), where the
 * name ends in the page's language ("overview.es"; Italian and Portuguese pages use the English pictures), or has no
 * language for pictures without words ("keys-moving"). A click shows it full size.
 */
export function StreamDeckShot({ name, alt }: { name: keyof typeof streamDeckShots; alt: string }) {
  const [width, height] = streamDeckShots[name];
  return (
    <figure className="nt-figure nt-shot" style={{ maxWidth: width }}>
      <ImageZoom src={`/images/stream-deck/${name}.webp`} alt={alt} width={width} height={height} />
    </figure>
  );
}

/**
 * A screenshot of the Nortif integration in Home Assistant (public/images/home-assistant/<name>.light.webp and
 * .dark.webp, 1.5x, placeholder data from a test Nortif Control: station Home, N0CALL, Drive Tower), where the name
 * ends in the page's language: "card.es". A click shows it full size.
 */
export function HaShot({ name, alt }: { name: keyof typeof haShots; alt: string }) {
  const [width, height] = haShots[name];
  return (
    <figure className="nt-figure nt-shot" style={{ maxWidth: width }}>
      {(['light', 'dark'] as const).map((theme) => (
        <span key={theme} className={theme === 'light' ? 'nt-light-only' : 'nt-dark-only'}>
          <ImageZoom src={`/images/home-assistant/${name}.${theme}.webp`} alt={alt} width={width} height={height} />
        </span>
      ))}
    </figure>
  );
}
