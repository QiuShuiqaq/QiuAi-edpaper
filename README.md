# QiuAi-edpaper

面向中文用户的 AI 学术写作工作台。

当前版本已经打通了 MVP 主链路：

- 研究入口与写作空间分离
- 文献上传与知识库构建
- Citation First 检索后生成
- 大纲生成、分节写作、在线编辑
- 引用证据查看与导出
- PostgreSQL + pgvector 本地开发链路

## 当前产品策略

为了保证知识库链路稳定，当前上传策略已经收敛为：

- `DOCX`：稳定支持，优先推荐
- `PDF`：允许上传，但如果解析超时或无法稳定处理，会直接提示用户转换为 `DOCX` 后重新上传

这是一条明确的产品降级策略，不再继续深挖当前 Windows 环境下的 PDF 解析稳定性问题。

## 本地运行

```bash
npm install
npm run dev
```

完整校验：

```bash
npm run lint
npm run typecheck
npm run build
```

## 数据库

启动本地 PostgreSQL + pgvector：

```bash
npm run db:up
npm run db:init
```

推荐环境变量：

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/qiuai_edpaper
```

常用命令：

```bash
npm run db:check
npm run db:logs
npm run db:down
```

## 模型配置

项目采用 OpenAI Compatible Provider Layer。

核心环境变量：

```env
OPENAI_API_KEY=...
OPENAI_BASE_URL=https://api.deepseek.com
OPENAI_MODEL=deepseek-v4-pro
```

当前默认策略：

- Provider 走统一适配层
- 对话与生成使用 DeepSeek V4
- DeepSeek embeddings 不可用时自动走本地回退策略

## 文档解析说明

当前解析链路：

- `DOCX`：走轻量文本提取后备解析器
- `PDF`：仍调用 Docling 链路，但只作为尽力而为能力

如果用户上传的 PDF 出现超时、内存不足、扫描页过多、图片页过多或公式页过多：

- 前端会直接提示“请转换为 DOCX 后重新上传”
- 后端不会继续引导用户反复重试复杂 PDF

## 健康检查

```bash
http://localhost:3000/api/system/health
```

健康状态：

- `ready`：依赖完整可用
- `degraded`：主流程可运行，但部分能力降级
- `unavailable`：当前实例不适合继续提供服务

## 目录结构

```text
src/
  app/
  components/
  features/
  lib/
  providers/
  services/
  database/
  types/
scripts/
docs/
```

## 发布前检查

请参考 [docs/release-readiness.md](docs/release-readiness.md)。
