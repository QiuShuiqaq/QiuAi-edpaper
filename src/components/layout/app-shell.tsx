"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BookOutlined,
  EditOutlined,
  MenuOutlined,
  PlusOutlined,
  SearchOutlined,
  SettingOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useAppShellState } from "@/hooks/use-app-shell-state";
import { cn } from "@/lib/utils";

const recentProjects = [
  {
    href: "/writing",
    title: "AI 教育研究",
    updatedAt: "2 小时前",
  },
  {
    href: "/writing",
    title: "Agent 技术发展趋势",
    updatedAt: "昨天",
  },
  {
    href: "/writing",
    title: "毕业论文",
    updatedAt: "3 天前",
  },
  {
    href: "/writing",
    title: "产品设计研究",
    updatedAt: "本周",
  },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { closeNav, isNavOpen, toggleNav } = useAppShellState();

  const activePanel = searchParams.get("panel");
  const panelBasePath = pathname === "/writing" ? "/writing" : "/workspace";

  const panelItems = [
    {
      href: `${panelBasePath}?panel=knowledge`,
      label: "知识库",
      icon: BookOutlined,
      isActive: activePanel === "knowledge",
    },
    {
      href: `${panelBasePath}?panel=realtime`,
      label: "实时库",
      icon: ThunderboltOutlined,
      isActive: activePanel === "realtime",
    },
  ] as const;

  return (
    <div className="min-h-screen bg-canvas">
      <button
        type="button"
        onClick={toggleNav}
        className="fixed left-4 top-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface-strong text-ink shadow-[var(--shadow)] lg:hidden"
        aria-label="打开导航"
      >
        <MenuOutlined className="text-[18px]" />
      </button>

      <div
        className={cn(
          "fixed inset-0 z-30 bg-[#1f1b17]/16 backdrop-blur-sm transition-opacity lg:hidden",
          isNavOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={closeNav}
        aria-hidden="true"
      />

      <div className="flex min-h-screen w-full">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-[288px] flex-col border-r border-line bg-[#f6f1e9] px-5 py-5 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
            isNavOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              className="rounded-[18px] px-2 py-2"
              onClick={closeNav}
            >
              <span className="text-[24px] font-semibold tracking-[-0.03em] text-ink">
                Qiu AI
              </span>
            </Link>
            <button
              type="button"
              onClick={closeNav}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-strong text-ink lg:hidden"
              aria-label="关闭导航"
            >
              <MenuOutlined className="text-[16px]" />
            </button>
          </div>

          <div className="mt-6 space-y-3">
            <Link
              href="/?new=1"
              onClick={closeNav}
              className="flex items-center gap-3 rounded-[20px] bg-ink px-4 py-4 text-[18px] font-medium text-white"
            >
              <PlusOutlined className="text-[16px]" />
              <span>新聊天</span>
            </Link>
            <Link
              href="/"
              onClick={closeNav}
              className="flex items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-4 text-[18px] text-ink-soft hover:border-line-strong hover:text-ink"
            >
              <SearchOutlined className="text-[16px]" />
              <span>搜索聊天</span>
            </Link>
          </div>

          <div className="mt-8 border-t border-line pt-8">
            <Link
              href="/writing"
              onClick={closeNav}
              className={cn(
                "flex items-center gap-3 rounded-[18px] px-4 py-3 text-[18px]",
                pathname === "/writing"
                  ? "bg-surface-strong text-ink shadow-[var(--shadow)]"
                  : "text-ink-soft hover:bg-surface hover:text-ink",
              )}
            >
              <EditOutlined className="text-[16px]" />
              <span>写作空间</span>
            </Link>
          </div>

          <div className="mt-8 border-t border-line pt-8">
            <nav className="space-y-2">
              {panelItems.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={closeNav}
                    className={cn(
                      "flex items-center gap-3 rounded-[18px] px-4 py-3 text-[18px]",
                      item.isActive
                        ? "bg-surface-strong text-ink shadow-[var(--shadow)]"
                        : "text-ink-soft hover:bg-surface hover:text-ink",
                    )}
                  >
                    <Icon className="text-[16px]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-8 min-h-0 flex-1 border-t border-line pt-8">
            <p className="px-4 text-[16px] text-ink-faint">最近项目</p>
            <div className="mt-4 space-y-2 overflow-y-auto pr-1">
              {recentProjects.map((project) => (
                <Link
                  key={project.title}
                  href={project.href}
                  onClick={closeNav}
                  className="block rounded-[18px] px-4 py-3 hover:bg-surface"
                >
                  <p className="text-[18px] text-ink">{project.title}</p>
                  <p className="mt-2 text-[16px] text-ink-soft">
                    最后编辑：{project.updatedAt}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <div className="border-t border-line pt-5">
            <Link
              href="/settings"
              onClick={closeNav}
              className={cn(
                "flex items-center gap-3 rounded-[18px] px-4 py-3 text-[18px]",
                pathname === "/settings"
                  ? "bg-surface-strong text-ink shadow-[var(--shadow)]"
                  : "text-ink-soft hover:bg-surface hover:text-ink",
              )}
            >
              <SettingOutlined className="text-[16px]" />
              <span>设置</span>
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1 lg:pl-0">
          <main className="min-h-screen px-4 pb-8 pt-20 lg:px-10 lg:pt-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
