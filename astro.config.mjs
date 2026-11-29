// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import pagefind from 'astro-pagefind';
import tailwindcss from '@tailwindcss/vite';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

/** KaTeX: allow only the \html… extensions used for colour-linking formula terms to plots. */
const katexOptions = {
  output: 'htmlAndMathml',
  trust: (/** @type {{ command: string }} */ ctx) => ctx.command.startsWith('\\html'),
  // KaTeX 0.19: a strict callback must return 'ignore' (or false) to silence a warning.
  strict: (/** @type {string} */ code) => (code === 'htmlExtension' ? 'ignore' : 'warn'),
};

export default defineConfig({
  site: 'https://thoma-git.github.io',
  base: '/aml-learn',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 'jsx' (the Astro 7 default) can drop spaces next to inline maths; true is lossless.
  compressHTML: true,
  integrations: [svelte(), mdx(), pagefind()],
  markdown: {
    // Astro 7's default Sätteri processor mishandles display maths; keep remark/rehype.
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, katexOptions]],
    }),
  },
  prefetch: { defaultStrategy: 'hover' },
  vite: { plugins: [tailwindcss()] },
});
