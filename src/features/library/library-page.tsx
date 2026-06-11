"use client";

import { useDeferredValue, useState, useTransition } from "react";
import {
  FilePdfOutlined,
  SearchOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Surface } from "@/components/ui/surface";
import { searchLibrary } from "@/services/documents-client";
import type { DocumentRecord, LibraryEvidenceCard } from "@/types/domain";

function getPageLabel(pageNumber: number | null) {
  return pageNumber !== null ? `第 ${pageNumber} 页` : "页码待补充";
}

function getDocumentMeta(document: DocumentRecord) {
  const pageLabel =
    document.pageCount !== null ? `${document.pageCount} 页` : "页数待补充";
  const chunkLabel =
    document.chunkCount !== null
      ? `${document.chunkCount} 个切片`
      : "切片待生成";

  return `${pageLabel} · ${chunkLabel}`;
}

export function LibraryPage({
  documents,
  initialEvidenceCards,
}: {
  documents: DocumentRecord[];
  initialEvidenceCards: LibraryEvidenceCard[];
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [results, setResults] = useState<LibraryEvidenceCard[]>([]);
  const [activeQuery, setActiveQuery] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSearching, startSearchTransition] = useTransition();

  const hasDocuments = documents.length > 0;
  const hasSearched = activeQuery.length > 0;
  const hasResults = results.length > 0;
  const readyDocuments = documents.filter((document) => document.status === "ready");
  const evidenceCards = hasSearched ? results : initialEvidenceCards;

  function handleSearch() {
    const trimmedQuery = deferredQuery.trim();

    if (!trimmedQuery) {
      setActiveQuery("");
      setResults([]);
      setErrorMessage("请输入检索内容后再搜索知识库。");
      return;
    }

    if (readyDocuments.length === 0) {
      setActiveQuery("");
      setResults([]);
      setErrorMessage("请先完成至少一篇文档的解析处理，再执行检索。");
      return;
    }

    setErrorMessage(null);

    startSearchTransition(async () => {
      try {
        const response = await searchLibrary(trimmedQuery);
        setActiveQuery(response.query);
        setResults(response.results);
      } catch (error) {
        setActiveQuery(trimmedQuery);
        setResults([]);
        setErrorMessage(
          error instanceof Error ? error.message : "知识库检索失败。",
        );
      }
    });
  }

  function resetResults() {
    setActiveQuery("");
    setResults([]);
    setErrorMessage(null);
  }

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="知识库"
        title="先找到可靠证据，再开始写作。"
        description="这里承担 MVP 的检索层职责。每次搜索都会返回可直接用于引用的证据，包含文档标题、章节信息、页码元数据以及原始切片内容。"
      />

      <Surface className="overflow-hidden p-0">
        <div className="grid gap-0 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="border-b border-line p-8 lg:border-r lg:border-b-0">
            <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
              证据检索
            </p>
            <h2 className="mt-4 font-serif text-[32px] leading-tight text-ink">
              按主题、术语或研究问题查找证据
            </h2>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-ink-soft">
              检索只会在已完成解析与切片的文档上执行，因此每条结果都能直接进入引用优先的生成链路。
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <label className="flex-1">
                <span className="sr-only">搜索知识库证据</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      handleSearch();
                    }
                  }}
                  placeholder="例如：RAG 文献综述中的引用准确性"
                  className="w-full rounded-[24px] border border-line bg-surface-strong px-6 py-4 text-lg text-ink outline-none transition focus:border-line-strong focus:bg-surface"
                />
              </label>
              <Button
                icon={isSearching ? <SyncOutlined spin /> : <SearchOutlined />}
                onClick={handleSearch}
                disabled={!hasDocuments || readyDocuments.length === 0 || isSearching}
                className="sm:self-start"
              >
                {isSearching ? "检索中..." : "搜索"}
              </Button>
            </div>

            {errorMessage ? (
              <p className="mt-4 text-base font-medium text-[#8a4335]">
                {errorMessage}
              </p>
            ) : null}

            <div className="mt-8 flex flex-wrap gap-3">
              <span className="rounded-full border border-line bg-surface px-4 py-2 text-base text-ink-soft">
                已上传 {documents.length} 篇文档
              </span>
              <span className="rounded-full border border-line bg-surface px-4 py-2 text-base text-ink-soft">
                可检索 {readyDocuments.length} 篇
              </span>
              <span className="rounded-full border border-line bg-surface px-4 py-2 text-base text-ink-soft">
                结果保留章节与页码信息
              </span>
            </div>
          </div>

          <div className="p-8">
            <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
              检索规则
            </p>
            <div className="mt-6 space-y-4">
              {[
                "只在已经完成解析的文档中执行搜索。",
                "每条结果必须保留文档标题、章节标题、页码和原始片段。",
                "如果没有找到证据，后续写作就不应生成对应结论。",
              ].map((item, index) => (
                <div
                  key={item}
                  className="rounded-[24px] border border-line bg-surface-strong p-5"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-base font-semibold text-ink">
                      {index + 1}
                    </div>
                    <p className="flex-1 text-lg leading-8 text-ink-soft">{item}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Surface>

      <div className="grid gap-8 xl:grid-cols-[0.9fr_1.1fr]">
        <Surface className="space-y-6">
          <div>
            <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
              文档
            </p>
            <h2 className="mt-4 font-serif text-[32px] leading-tight text-ink">
              当前知识库文档
            </h2>
          </div>

          {hasDocuments ? (
            <div className="space-y-4">
              {documents.map((document) => (
                <div
                  key={document.id}
                  className="rounded-[24px] border border-line bg-surface-strong p-5"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-ink">
                      <FilePdfOutlined className="text-[20px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-xl font-semibold text-ink">
                          {document.title}
                        </p>
                        <span className="rounded-full border border-line bg-surface px-4 py-2 text-base text-ink-soft">
                          {document.statusLabel}
                        </span>
                      </div>
                      <p className="mt-3 text-base leading-7 text-ink-soft">
                        {document.summary}
                      </p>
                      <p className="mt-3 text-base text-ink-soft">
                        {getDocumentMeta(document)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] border border-dashed border-line-strong bg-surface-strong p-8 text-center">
              <p className="font-serif text-[32px] leading-tight text-ink">
                还没有源文档
              </p>
              <p className="mt-4 text-lg leading-8 text-ink-soft">
                请先上传论文并完成处理。待切片产物生成后，这里会展示可追溯的真实证据。
              </p>
            </div>
          )}
        </Surface>

        <Surface className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-base font-medium uppercase tracking-[0.18em] text-ink-faint">
                证据
              </p>
              <h2 className="mt-4 font-serif text-[32px] leading-tight text-ink">
                {hasSearched
                  ? `“${activeQuery}” 的检索结果`
                  : "写作前可用证据预览"}
              </h2>
            </div>
            {hasSearched ? (
              <Button variant="secondary" onClick={resetResults}>
                重置
              </Button>
            ) : null}
          </div>

          {isSearching ? (
            <div className="grid gap-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={`search-skeleton-${index}`}
                  className="h-[184px] animate-pulse rounded-[24px] border border-line bg-surface-strong"
                />
              ))}
            </div>
          ) : null}

          {!isSearching && evidenceCards.length > 0 ? (
            <div className="space-y-4">
              {evidenceCards.map((evidence) => (
                <div
                  key={evidence.id}
                  className="rounded-[24px] border border-line bg-surface-strong p-6"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full bg-accent-soft px-4 py-2 text-base font-medium text-accent">
                      {evidence.documentTitle}
                    </span>
                    <span className="rounded-full border border-line px-4 py-2 text-base text-ink-soft">
                      {evidence.sectionTitle}
                    </span>
                    <span className="rounded-full border border-line px-4 py-2 text-base text-ink-soft">
                      {getPageLabel(evidence.pageNumber)}
                    </span>
                  </div>
                  <p className="mt-5 text-lg leading-8 text-ink">{evidence.excerpt}</p>
                  <p className="mt-4 text-base leading-7 text-ink-soft">
                    命中原因：{evidence.relevance}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {!isSearching && hasSearched && !hasResults ? (
            <div className="rounded-[24px] border border-dashed border-line-strong bg-surface-strong p-8 text-center">
              <p className="font-serif text-[32px] leading-tight text-ink">
                暂未找到证据
              </p>
              <p className="mt-4 text-lg leading-8 text-ink-soft">
                可以尝试更具体的术语、作者名或章节主题。如果检索不到证据，相关内容就应保持不可生成。
              </p>
            </div>
          ) : null}

          {!isSearching && !hasSearched && evidenceCards.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-line-strong bg-surface-strong p-8 text-center">
              <p className="font-serif text-[32px] leading-tight text-ink">
                暂无切片证据
              </p>
              <p className="mt-4 text-lg leading-8 text-ink-soft">
                完成解析与切片后，这里会显示可追溯的原始片段，用于写作与引用映射。
              </p>
            </div>
          ) : null}
        </Surface>
      </div>
    </div>
  );
}
