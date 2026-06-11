export type ModelConfig = {
  apiKeyPresent: boolean;
  baseUrl: string;
  model: string;
  embeddingModel: string;
};

export function getModelConfig(): ModelConfig {
  return {
    apiKeyPresent: Boolean(process.env.OPENAI_API_KEY),
    baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.deepseek.com",
    model: process.env.OPENAI_MODEL ?? "deepseek-v4-pro",
    embeddingModel:
      process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small",
  };
}
