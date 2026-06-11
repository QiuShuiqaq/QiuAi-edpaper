export const databaseTables = [
  "documents",
  "document_chunks",
  "embeddings",
  "projects",
  "articles",
  "citations",
  "user_settings",
] as const;

export const databaseDesignNotes = [
  "document_chunks 必须保留 document_id、page_number、section_title 和 chunk_text。",
  "citations 必须能关联到 article paragraph 与原始 chunk，保证点击引用即可回看原文。",
  "provider 配置放在 user_settings，避免在业务代码中写死模型供应商。",
];
