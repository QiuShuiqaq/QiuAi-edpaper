export type RecentProject = {
  href: string;
  title: string;
  updatedAt: string;
  description: string;
};

const fallbackProjects: RecentProject[] = [
  {
    href: "/writing",
    title: "AI 教育研究",
    updatedAt: "今天 14:32",
    description: "继续整理课堂应用、评价方式与伦理讨论。",
  },
  {
    href: "/writing",
    title: "Agent 技术发展趋势",
    updatedAt: "昨天",
    description: "补充多智能体协作与工具调用章节。",
  },
  {
    href: "/writing",
    title: "毕业论文",
    updatedAt: "3 天前",
    description: "继续完善文献综述与研究方法部分。",
  },
  {
    href: "/writing",
    title: "产品设计研究",
    updatedAt: "本周",
    description: "回到案例分析与用户行为证据整理。",
  },
];

export function getRecentProjects(
  currentTopic?: string,
  currentUpdatedAt?: string,
): RecentProject[] {
  if (!currentTopic) {
    return fallbackProjects;
  }

  return [
    {
      href: "/writing",
      title: currentTopic,
      updatedAt: currentUpdatedAt ?? "刚刚",
      description: "继续当前研究，回到大纲确认或章节写作。",
    },
    ...fallbackProjects.filter((item) => item.title !== currentTopic).slice(0, 3),
  ];
}
