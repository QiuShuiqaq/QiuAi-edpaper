CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  language VARCHAR(16) NOT NULL DEFAULT 'zh-CN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY,
  project_id UUID REFERENCES projects (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  authors TEXT[] NOT NULL DEFAULT '{}',
  year INTEGER,
  page_count INTEGER,
  chunk_count INTEGER,
  format VARCHAR(16),
  original_filename TEXT,
  storage_path TEXT,
  size_bytes BIGINT,
  source_type VARCHAR(16) NOT NULL DEFAULT 'upload',
  parser_name TEXT,
  status VARCHAR(32) NOT NULL,
  status_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  error_message TEXT,
  processing_warnings_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS document_chunks (
  id UUID PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  page_number INTEGER,
  section_title TEXT,
  chunk_text TEXT NOT NULL,
  char_count INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS document_chunks_document_chunk_index_idx
  ON document_chunks (document_id, chunk_index);

CREATE TABLE IF NOT EXISTS embeddings (
  id UUID PRIMARY KEY,
  document_chunk_id UUID NOT NULL REFERENCES document_chunks (id) ON DELETE CASCADE,
  model_name TEXT NOT NULL,
  vector vector(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS embeddings_vector_cosine_idx
  ON embeddings
  USING ivfflat (vector vector_cosine_ops)
  WITH (lists = 100);

CREATE TABLE IF NOT EXISTS articles (
  id UUID PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  outline_json JSONB NOT NULL,
  content_json JSONB NOT NULL,
  export_markdown TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citations (
  id UUID PRIMARY KEY,
  article_id UUID NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  paragraph_key TEXT NOT NULL,
  citation_label TEXT NOT NULL,
  document_id UUID NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  document_chunk_id UUID NOT NULL REFERENCES document_chunks (id) ON DELETE CASCADE,
  page_number INTEGER,
  section_title TEXT,
  quoted_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS citations_article_paragraph_idx
  ON citations (article_id, paragraph_key);

CREATE TABLE IF NOT EXISTS user_settings (
  id UUID PRIMARY KEY,
  default_provider TEXT NOT NULL,
  openai_base_url TEXT NOT NULL,
  openai_model TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
