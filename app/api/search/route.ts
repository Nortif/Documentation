import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/source';

export const revalidate = false;

// Static search index (built once, searched in the browser); one set of records per language.
export const { staticGET: GET } = createFromSource(source);
