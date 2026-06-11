export type EvidenceReference = {
  documentId: string;
  documentTitle: string;
  sectionTitle: string;
  pageNumber: number | null;
  chunkText: string;
  chunkIndex: number;
};

export type GenerateInput = {
  mode: "outline" | "section";
  topic: string;
  evidence: EvidenceReference[];
};

export type RewriteInput = {
  instruction: "rewrite" | "continue" | "shorten" | "expand" | "academic-style";
  selection: string;
  evidence: EvidenceReference[];
};

export type EmbeddingInput = {
  texts: string[];
};

export type EmbeddingVector = {
  id: string;
  model: string;
  vector: number[];
  source: "remote" | "fallback";
};

export type ProviderInvocation = {
  provider: string;
  model: string;
  promptRule: string;
  mode?: GenerateInput["mode"] | "rewrite";
  selectionLength?: number;
  output: string;
  source: "remote" | "fallback";
};

export interface ModelProvider {
  generate(input: GenerateInput): Promise<ProviderInvocation>;
  rewrite(input: RewriteInput): Promise<ProviderInvocation>;
  embedding(input: EmbeddingInput): Promise<EmbeddingVector[]>;
}
