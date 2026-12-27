// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://jmlc643.github.io',
  base: '/portafolio-jmlc',
  trailingSlash: 'ignore',
  build: { inlineStylesheets: 'always' },
});
