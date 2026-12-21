// @ts-check
import { defineConfig } from 'astro/config';

// the site lives at the root of freedomclient.github.io
export default defineConfig({
	site: 'https://freedomclient.github.io',
	build: { inlineStylesheets: 'auto' },
});
