"use client";

import {
  CheckCircleOutlined,
  FileTextOutlined,
  MoonOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { Surface } from "@/components/ui/surface";
import type { ModelConfig } from "@/lib/model-config";

const writingPreferences = [
  {
    title: "学术写作模式",
    description:
      "默认保持客观、中立、可引用的学术表达，不使用营销式或口语化措辞。",
  },
  {
    title: "大纲优先",
    description:
      "先生成结构，再按章节推进写作，避免直接生成整篇长文。",
  },
  {
    title: "逐段可编辑",
    description:
      "每一段内容都可以继续改写、扩写、精简或删除，始终保留人工控制权。",
  },
] as const;

const exportPreferences = ["Markdown", "DOCX", "PDF"] as const;

function getWorkspaceStatus(apiKeyPresent: boolean) {
  return apiKeyPresent ? "增强写作已启用" : "基础写作已启用";
}

function getWorkspaceDescription(apiKeyPresent: boolean) {
  return apiKeyPresent
    ? "当前工作台可以使用云端增强生成能力，同时继续遵守引用优先的写作链路。"
    : "当前工作台仍可继续使用基础写作能力，引用优先与可追溯规则保持不变。";
}

export function SettingsPage({ config }: { config: ModelConfig }) {
  return (
    <div className="mx-auto max-w-[1120px] space-y-8">
      <div className="max-w-3xl">
        <p className="text-[16px] uppercase tracking-[0.12em] text-ink-faint">
          设置
        </p>
        <h1 className="mt-4 text-[40px] font-serif leading-tight text-ink">
          把复杂配置藏起来，只保留与你写作结果有关的偏好
        </h1>
        <p className="mt-4 text-[18px] leading-8 text-ink-soft">
          这里不讨论技术实现。你只需要确认工作台如何帮助你完成研究、写作与导出。
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Surface>
          <div className="flex items-center gap-3">
            <SafetyCertificateOutlined className="text-[18px] text-accent" />
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
              写作护栏
            </h2>
          </div>

          <div className="mt-6 space-y-4">
            {writingPreferences.map((item) => (
              <div
                key={item.title}
                className="rounded-[24px] border border-line bg-surface-strong p-5"
              >
                <p className="text-[20px] font-semibold text-ink">{item.title}</p>
                <p className="mt-3 text-[18px] leading-8 text-ink-soft">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </Surface>

        <Surface>
          <div className="flex items-center gap-3">
            <CheckCircleOutlined className="text-[18px] text-accent" />
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
              当前状态
            </h2>
          </div>

          <div className="mt-6 rounded-[28px] border border-line bg-surface-strong p-6">
            <span className="inline-flex rounded-full bg-accent-soft px-4 py-2 text-[16px] font-medium text-accent">
              {getWorkspaceStatus(config.apiKeyPresent)}
            </span>
            <p className="mt-5 text-[24px] font-semibold leading-tight text-ink">
              {getWorkspaceDescription(config.apiKeyPresent)}
            </p>
            <p className="mt-4 text-[18px] leading-8 text-ink-soft">
              无论当前是否启用增强能力，系统都会坚持先检索证据、再生成内容，并保留可追溯引用。
            </p>
          </div>

          <div className="mt-4 rounded-[28px] border border-line bg-surface-strong p-6">
            <div className="flex items-center gap-3">
              <MoonOutlined className="text-[18px] text-accent" />
              <p className="text-[20px] font-semibold text-ink">界面偏好</p>
            </div>
            <p className="mt-4 text-[18px] leading-8 text-ink-soft">
              当前版本默认提供专注写作的浅色工作台，减少噪声，让编辑器始终保持视觉核心。
            </p>
          </div>
        </Surface>
      </div>

      <Surface>
        <div className="flex items-center gap-3">
          <FileTextOutlined className="text-[18px] text-accent" />
          <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-ink">
            导出偏好
          </h2>
        </div>
        <p className="mt-4 max-w-3xl text-[18px] leading-8 text-ink-soft">
          导出不是默认入口，它只在你完成写作之后出现。当前支持以下格式。
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {exportPreferences.map((format) => (
            <span
              key={format}
              className="rounded-full border border-line bg-surface-strong px-4 py-2 text-[16px] text-ink-soft"
            >
              {format}
            </span>
          ))}
        </div>
      </Surface>
    </div>
  );
}
