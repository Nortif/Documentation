import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import { BridgeShot, Figure, HaShot, Legend, NodeRedShot, ProgramShot, Screen, Screens, Shot, StreamDeckShot } from './figure';

export function getMDXComponents(components?: MDXComponents) {
  return { ...defaultMdxComponents, BridgeShot, Figure, HaShot, Legend, NodeRedShot, ProgramShot, Screen, Screens, Shot, StreamDeckShot, ...components } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
