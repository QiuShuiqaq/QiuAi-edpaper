import { createHash } from "node:crypto";
import { getModelConfig } from "@/lib/model-config";
import type {
  EmbeddingVector,
  EmbeddingInput,
  GenerateInput,
  ModelProvider,
  ProviderInvocation,
  RewriteInput,
} from "@/types/provider";

export const CITATION_FIRST_RULE =
  "If evidence is not found in retrieved documents, do not generate the claim.";
const FALLBACK_EMBEDDING_DIMENSIONS = 1536;

function isDeepSeekBaseUrl(baseUrl: string) {
  try {
    const normalized = new URL(baseUrl);
    return normalized.hostname.toLowerCase().includes("deepseek.com");
  } catch {
    return baseUrl.toLowerCase().includes("deepseek.com");
  }
}

function formatEvidenceBlock(input: GenerateInput | RewriteInput) {
  return input.evidence
    .map(
      (item, index) =>
        `[${index + 1}] ${item.documentTitle} | ${item.sectionTitle} | ${
          item.pageNumber !== null ? `Page ${item.pageNumber}` : "Page pending"
        }\n${item.chunkText}`,
    )
    .join("\n\n");
}

function buildGeneratePrompt(input: GenerateInput) {
  const evidenceBlock = formatEvidenceBlock(input);

  if (input.mode === "outline") {
    return [
      "You are an academic writing assistant for Chinese researchers.",
      CITATION_FIRST_RULE,
      'Return valid JSON with this shape: {"abstract":"string","outline":[{"title":"string","goal":"string"}]}.',
      "Create 4 concise literature-review sections.",
      `Topic: ${input.topic}`,
      `Evidence:\n${evidenceBlock}`,
    ].join("\n\n");
  }

  return [
    "You are an academic writing assistant for Chinese researchers.",
    CITATION_FIRST_RULE,
    'Return valid JSON with this shape: {"paragraphs":["string","string","string"]}.',
    "Write 3 academic paragraphs grounded only in the evidence. Keep inline citation labels like [1] [2] when supported by evidence.",
    `Topic: ${input.topic}`,
    `Evidence:\n${evidenceBlock}`,
  ].join("\n\n");
}

function buildRewritePrompt(input: RewriteInput) {
  const evidenceBlock = formatEvidenceBlock(input);

  return [
    "You are an academic writing assistant for Chinese researchers.",
    CITATION_FIRST_RULE,
    `Apply this instruction to the selected passage: ${input.instruction}.`,
    "Return plain text only. Keep an academic, neutral, evidence-grounded tone. Preserve or append inline citation labels like [1] [2] when supported by the evidence.",
    `Selected passage: ${input.selection}`,
    `Evidence:\n${evidenceBlock}`,
  ].join("\n\n");
}

function extractTextContent(payload: unknown) {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("choices" in payload) ||
    !Array.isArray(payload.choices) ||
    payload.choices.length === 0
  ) {
    return null;
  }

  const firstChoice = payload.choices[0];

  if (
    typeof firstChoice !== "object" ||
    firstChoice === null ||
    !("message" in firstChoice)
  ) {
    return null;
  }

  const message = firstChoice.message;

  if (
    typeof message === "object" &&
    message !== null &&
    "content" in message &&
    typeof message.content === "string"
  ) {
    return message.content;
  }

  return null;
}

function extractEmbeddingVectors(payload: unknown) {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("data" in payload) ||
    !Array.isArray(payload.data)
  ) {
    return null;
  }

  const vectors = payload.data
    .map((item) => {
      if (
        typeof item !== "object" ||
        item === null ||
        !("embedding" in item) ||
        !Array.isArray(item.embedding)
      ) {
        return null;
      }

      const embedding = item.embedding.map((value: unknown) => Number(value));

      if (
        embedding.length !== FALLBACK_EMBEDDING_DIMENSIONS ||
        embedding.some((value: number) => Number.isNaN(value))
      ) {
        return null;
      }

      return embedding;
    })
    .filter((item): item is number[] => item !== null);

  return vectors.length > 0 ? vectors : null;
}

function normalizeVector(vector: number[]) {
  const magnitude = Math.sqrt(
    vector.reduce((sum, value) => sum + value * value, 0),
  );

  if (magnitude === 0) {
    return vector;
  }

  return vector.map((value) => value / magnitude);
}

function createFallbackEmbedding(text: string) {
  const vector = Array.from(
    { length: FALLBACK_EMBEDDING_DIMENSIONS },
    () => 0,
  );
  const normalizedText = text.normalize("NFKC").trim();
  const units = Array.from(normalizedText);

  if (units.length === 0) {
    return vector;
  }

  for (let index = 0; index < units.length; index += 1) {
    const current = units[index];
    const next = units[index + 1] ?? "";
    const token = `${current}${next}`;
    const digest = createHash("sha256")
      .update(`${index}:${token}`)
      .digest();

    for (let offset = 0; offset < digest.length; offset += 4) {
      const bucket =
        digest.readUInt32BE(offset) % FALLBACK_EMBEDDING_DIMENSIONS;
      const sign = digest[offset] % 2 === 0 ? 1 : -1;
      vector[bucket] += sign * 0.25;
    }
  }

  return normalizeVector(vector);
}

function createFallbackEmbeddings(input: EmbeddingInput): EmbeddingVector[] {
  return input.texts.map((text, index) => ({
    id: `embedding-${index + 1}`,
    model: `fallback-${FALLBACK_EMBEDDING_DIMENSIONS}d`,
    vector: createFallbackEmbedding(text),
    source: "fallback",
  }));
}

export class OpenAICompatibleProvider implements ModelProvider {
  readonly config = getModelConfig();

  private shouldUseFallbackEmbeddings() {
    if (!this.config.apiKeyPresent) {
      return true;
    }

    return isDeepSeekBaseUrl(this.config.baseUrl);
  }

  private async callChatCompletion(
    mode: ProviderInvocation["mode"],
    prompt: string,
    selectionLength?: number,
  ): Promise<ProviderInvocation> {
    if (!this.config.apiKeyPresent) {
      return {
        provider: this.config.baseUrl,
        model: this.config.model,
        mode,
        selectionLength,
        promptRule: CITATION_FIRST_RULE,
        output: "",
        source: "fallback",
      };
    }

    try {
      const response = await fetch(
        `${this.config.baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: this.config.model,
            temperature: 0.2,
            messages: [
              {
                role: "system",
                content:
                  "You produce grounded academic writing and must follow the citation rule exactly.",
              },
              {
                role: "user",
                content: prompt,
              },
            ],
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`Provider request failed with status ${response.status}.`);
      }

      const payload = (await response.json()) as unknown;
      const output = extractTextContent(payload);

      if (!output) {
        throw new Error("Provider returned no text output.");
      }

      return {
        provider: this.config.baseUrl,
        model: this.config.model,
        mode,
        selectionLength,
        promptRule: CITATION_FIRST_RULE,
        output,
        source: "remote",
      };
    } catch {
      return {
        provider: this.config.baseUrl,
        model: this.config.model,
        mode,
        selectionLength,
        promptRule: CITATION_FIRST_RULE,
        output: "",
        source: "fallback",
      };
    }
  }

  async generate(input: GenerateInput) {
    return this.callChatCompletion(input.mode, buildGeneratePrompt(input));
  }

  async rewrite(input: RewriteInput) {
    return this.callChatCompletion(
      "rewrite",
      buildRewritePrompt(input),
      input.selection.length,
    );
  }

  async embedding(input: EmbeddingInput) {
    if (this.shouldUseFallbackEmbeddings()) {
      return createFallbackEmbeddings(input);
    }

    try {
      const response = await fetch(
        `${this.config.baseUrl.replace(/\/$/, "")}/embeddings`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: this.config.embeddingModel,
            input: input.texts,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`Embedding request failed with status ${response.status}.`);
      }

      const payload = (await response.json()) as unknown;
      const vectors = extractEmbeddingVectors(payload);

      if (!vectors || vectors.length !== input.texts.length) {
        throw new Error("Provider returned invalid embedding output.");
      }

      return vectors.map((vector, index) => ({
        id: `embedding-${index + 1}`,
        model: this.config.embeddingModel,
        vector,
        source: "remote" as const,
      }));
    } catch {
      return createFallbackEmbeddings(input);
    }
  }
}
