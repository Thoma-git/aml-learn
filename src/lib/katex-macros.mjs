/** KaTeX macros shared by the Markdown pipeline and the symbol strip. */
export const katexMacros = {
  // conditional independence, A ⊥⊥ B | Z
  '\\indep': '\\mathrel{\\perp\\!\\!\\!\\perp}',
  // \sym{id}{tex}: a term that opens the symbol card `id` of the unit's Symbols list on hover or tap
  '\\sym': '\\htmlData{sym=#1}{#2}',
};
