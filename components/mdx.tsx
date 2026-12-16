import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import { Figure, Legend } from './figure';

export function getMDXComponents(components?: MDXComponents) {
  return { ...defaultMdxComponents, Figure, Legend, ...components } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
