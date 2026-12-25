// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import pagefind from 'astro-pagefind';
import tailwindcss from '@tailwindcss/vite';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { katexMacros } from './src/lib/katex-macros.mjs';

/** KaTeX: allow only the \html… extensions used for colour-linking formula terms to plots. */
const katexOptions = {
  output: 'htmlAndMathml',
  macros: katexMacros,
  trust: (/** @type {{ command: string }} */ ctx) => ctx.command.startsWith('\\html'),
  // KaTeX 0.19: a strict callback must return 'ignore' (or false) to silence a warning.
  strict: (/** @type {string} */ code) => (code === 'htmlExtension' ? 'ignore' : 'warn'),
};

/**
 * Display maths scrolls sideways on narrow screens; a scrollable region must be reachable by
 * keyboard (WCAG 2.1.1), so every .katex-display becomes focusable.
 */
function focusableDisplayMath() {
  /** @param {any} node */
  const walk = (node) => {
    const cls = node.properties?.className;
    if (node.type === 'element' && Array.isArray(cls) && cls.includes('katex-display')) node.properties.tabIndex = 0;
    node.children?.forEach(walk);
  };
  return walk;
}

/** Tables wider than the column scroll inside their own focusable frame instead of widening the page. */
function scrollableTables() {
  /** @param {any} node */
  const walk = (node) => {
    node.children?.forEach(walk);
    node.children = node.children?.map((/** @type {any} */ child) =>
      child.type === 'element' && child.tagName === 'table'
        ? {
            type: 'element',
            tagName: 'div',
            properties: { className: ['prose-table'], tabIndex: 0, role: 'group', ariaLabel: 'Table' },
            children: [child],
          }
        : child,
    );
  };
  return walk;
}

export default defineConfig({
  site: 'https://thoma-git.github.io',
  base: '/aml-learn',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 'jsx' (the Astro 7 default) can drop spaces next to inline maths; true is lossless.
  compressHTML: true,
  integrations: [svelte(), mdx(), pagefind()],
  markdown: {
    // the default theme's grey comments are too faint to read (contrast 3:1)
    shikiConfig: { theme: 'github-dark-high-contrast' },
    // Astro 7's default Sätteri processor mishandles display maths; keep remark/rehype.
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, katexOptions], focusableDisplayMath, scrollableTables],
    }),
  },
  prefetch: { defaultStrategy: 'hover' },
  vite: { plugins: [tailwindcss()] },
});
