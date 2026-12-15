import type { UiIconName } from "../components/awesome-ui/UiIcon";

export type DomainId =
  | "ai-agent"
  | "ai-gateway"
  | "one-suite"
  | "apps-security"
  | "automation"
  | "infra-games";

export type ProjectAccess = "public" | "service" | "oss";

export interface DomainMeta {
  id: DomainId;
  label: string;
  shortLabel: string;
  icon: UiIconName;
  tagline: string;
  /** CSS color token used on the Hero Constellation and visual highlights. */
  accentVar: string;
}

export interface ProjectItem {
  id: string;
  brand: string;
  slug: string;
  domain: DomainId;
  access: ProjectAccess;
  featured?: boolean;
  /** Set true to hide an entry without deleting its metadata. */
  hidden?: boolean;
  icon: UiIconName;
  /** Optional v2 monoline project icon exported under public/icons/projects/. */
  logoUrl?: string;
  tagline: string;
  summary: string;
  highlights: string[];
  stack: string[];
  liveUrl?: string;
  repoUrl?: string;
  statusLabel?: string;
}

export const DOMAIN_LIST: DomainMeta[] = [
  {
    id: "ai-agent",
    label: "AI 与 Agent 平台",
    shortLabel: "AI & Agent",
    icon: "cpu",
    tagline: "零信任多智能体控制面、实时博弈决策运行时与多模态创作平台。",
    accentVar: "var(--accent)",
  },
  {
    id: "ai-gateway",
    label: "AI 网关与协议调度",
    shortLabel: "AI 网关",
    icon: "git-branch",
    tagline: "单模型粒度熔断、协议双向无损流式转译与多账号出口粘性路由。",
    accentVar: "var(--stage-1)",
  },
  {
    id: "one-suite",
    label: "One 生产力套件",
    shortLabel: "One 套件",
    icon: "layers",
    tagline: "邮件聚合、端侧图像修补、状态机视频渲染与内容溯源轻量工具组。",
    accentVar: "var(--stage-2)",
  },
  {
    id: "apps-security",
    label: "安全、桌面与前端基建",
    shortLabel: "安全与基建",
    icon: "shield",
    tagline: "开源 UI 组件库、零知识加密保险库、跨端互联与分发存储中枢。",
    accentVar: "var(--stage-4)",
  },
  {
    id: "automation",
    label: "自动化与端侧工程",
    shortLabel: "自动化",
    icon: "terminal",
    tagline: "Playwright 移动驱动、语义蒸馏工作流、人机验证求解与全自动巡检。",
    accentVar: "var(--warn)",
  },
  {
    id: "infra-games",
    label: "站群、网络与创意应用",
    shortLabel: "站群与创意",
    icon: "globe",
    tagline: "出海资源枢纽、Mesh 双栈代理底座、量化看板与自研网页游戏矩阵。",
    accentVar: "var(--leaf)",
  },
];

export const ACCESS_META: Record<
  ProjectAccess,
  { label: string; tone: "emerald" | "amber" | "indigo" }
> = {
  public: { label: "公开直达", tone: "emerald" },
  service: { label: "自建服务", tone: "amber" },
  oss: { label: "开源项目", tone: "indigo" },
};

/**
 * Editable single source of truth for all active Mango (@dengyie) projects & services.
 * To hide any item from the page and live site directory, set `hidden: true`.
 */
export const PROJECTS: ProjectItem[] = [
  // ── 1. AI & Agent Platforms ──
  {
    id: "agent-fleet",
    brand: "AgentFleet",
    slug: "agent-fleet",
    domain: "ai-agent",
    access: "service",
    featured: true,
    icon: "cpu",
    logoUrl: "/icons/projects/agent-fleet.png",
    tagline: "Push-Only 零信任多智能体遥测、Native Session 归档与执行控制面。",
    summary:
      "面向跨端、边、云节点的自主编码 Agent 控制平面，统一调度 Claude Code、Codex CLI、Hermes、AGY 与 ZCode，支持亚秒级 SSE 推流与 Lease 租约命令隔离。",
    highlights: [
      "节点无需暴露公网入站端口即可实现零信任反向上报与安全脱敏",
      "支持 Native Session 全量对话归档与工作区目录白名单沙盒",
      "Hub 与多端 Client 全栈版本化部署，覆盖 macOS / Windows / Linux",
    ],
    stack: ["Go", "React", "SSE", "SQLite"],
    liveUrl: "https://agent.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/agent-fleet",
    statusLabel: "v6.8.8 运行中",
  },
  {
    id: "decidex",
    brand: "DecideX",
    slug: "decidex",
    domain: "ai-agent",
    access: "public",
    featured: true,
    icon: "zap",
    tagline: "面向 System One 模型的超低延迟强类型决策基座与 Balatro 浏览器顾问。",
    summary:
      "确立证据装配、模型研判、安全门控、确定性保底与遥测记忆五阶段决策管道，并在 Balatro（小丑牌）WebAssembly 端完成浏览器内实时算分与决策闭环。",
    highlights: [
      "解耦意图评估与物理动作，在实时博弈中实现亚百毫秒级确定性决策",
      "统一纳管千级并发 KeyPool 账号池，具备指数退避与原子落盘能力",
      "内置 love.js WebAssembly 移植版本与高阶牌型协同模拟引擎",
    ],
    stack: ["Python", "Pydantic", "WebAssembly", "CDP"],
    liveUrl: "https://balatro.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/decidex",
    statusLabel: "MIT 开源 · 在线 Demo",
  },
  {
    id: "open-pet",
    brand: "OpenPet",
    slug: "open-pet",
    domain: "ai-agent",
    access: "service",
    icon: "sparkles",
    tagline: "融合双轨 Live2D 骨架驱动、多模态对话与桌面 Agent API 的虚拟桌面伴侣。",
    summary:
      "采用 Electron + React + 本地 Node Sidecar 与远端 Mesh GPU Worker 协同架构，支持 Spine 3.8–4.2 导入、See-through 图层拆分与 7-gate Rig 质量校验。",
    highlights: [
      "双轨 Live2D 渲染（自研 MIT Rig 与 BYO Cubism），进程隔离导出插件",
      "内置多模态对话、语音交互与插件化任务调度管线",
      "远端 GPU Worker 通过加密网格提供高吞吐资产推理与评测",
    ],
    stack: ["Electron", "React", "Live2D", "Node.js"],
    liveUrl: "https://openpet.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/open-pet",
    statusLabel: "v2.0 在线",
  },
  {
    id: "ai-novel-forge",
    brand: "NovelForge",
    slug: "ai-novel-forge",
    domain: "ai-agent",
    access: "service",
    icon: "book-open",
    tagline: "长篇网文辅助创作平台、角色连续性核对与多形态有声有画生产工作区。",
    summary:
      "围绕长上下文稳定性与正文质量设计的创作平台，集成大纲状态机、事实连续性 JIT 校验、漫画分镜流与 M4B 有声书一键合成。",
    highlights: [
      "JIT 身份与设定缓存前缀机制，大幅降低长章节连续生成成本",
      "内置正文质量环与连续性评估门禁，防止角色设定与时间线漂移",
      "支持从小说正文直出多角色有声读物与分镜工作流",
    ],
    stack: ["TypeScript", "Docker", "LLM Workflow", "SQLite"],
    liveUrl: "https://ainovel.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/AI-Novel-Forge",
    statusLabel: "在线服务",
  },
  {
    id: "awesome-skills",
    brand: "AwesomeSkills",
    slug: "awesome-skills",
    domain: "ai-agent",
    access: "oss",
    icon: "tool",
    tagline: "面向工程实践、UI 装配、移动自动化与容器组网的生产级 Agent Skill 集合。",
    summary:
      "沉淀日常开发与运维中的标准 SOP 与可执行工作流，覆盖 awesome-ui-kit、phone-playwright、grok-search、render-engine 与 obsidian-doc-router。",
    highlights: [
      "严格去敏开源分发，自带自动化包校验与跨工作区漂移检测测试",
      "提供结构化门禁规范与参考配方，减少 Agent 重复试错成本",
      "兼容多种主流编码 Agent 运行时与标准 MCP 协议",
    ],
    stack: ["Python", "Markdown", "Playwright", "Shell"],
    repoUrl: "https://github.com/dengyie/awesome-skills",
    statusLabel: "持续维护",
  },
  {
    id: "daily-report",
    brand: "DailyReport",
    slug: "daily-report",
    domain: "ai-agent",
    access: "oss",
    icon: "file-text",
    tagline: "自动化 AI 资讯与 GitHub 趋势日报 / 周报发现、核验与排版引擎。",
    summary:
      "由多源信息发现、四级阶梯模型兜底、信息密度防薄校验与确定性渲染构成的自动编排流水线，每日定时产出结构化技术简报与海报。",
    highlights: [
      "具备网关探针、模型阶梯自动降档与产物密度硬校验门禁",
      "跨脚本实体别名归并，合并同类讨论减少重复要点噪音",
      "周报自动聚合模式与失败告警闭环，无人值守稳定出刊",
    ],
    stack: ["Node.js", "Shell", "LLM Pipeline", "Grok Search"],
    repoUrl: "https://github.com/dengyie/DallyReport",
    statusLabel: "每日自动出刊",
  },

  // ── 2. AI Gateway & Protocol Routing ──
  {
    id: "mango-api",
    brand: "MangoApi",
    slug: "api-hub",
    domain: "ai-gateway",
    access: "service",
    icon: "git-branch",
    logoUrl: "/icons/projects/api-hub.png",
    tagline: "高可用 LLM 与多模态统一负载均衡网关，集成自研单模型粒度熔断器。",
    summary:
      "基于 Go + SQLite WAL 构建的蓝绿双槽生产 API 网关，纳管上百条上游渠道与多模态任务插件，专注流式稳定性、预算硬熔断与推理上下文隔离。",
    highlights: [
      "自研单模型粒度动态 Circuit Breaker 与半开探测租约调度",
      "StreamScannerHandler 伪 200 空流与哨兵帧扣留拦截，保障首字交付",
      "支持异步音视频任务插件运行时（Sora / 图像与视频轮询桥接）",
    ],
    stack: ["Go", "Gin", "SQLite WAL", "LoadBalancer"],
    liveUrl: "https://api.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/apihub",
    statusLabel: "蓝绿双槽高可用",
  },
  {
    id: "opencode2api",
    brand: "OpenCode2API",
    slug: "opencode2api",
    domain: "ai-gateway",
    access: "oss",
    icon: "terminal",
    tagline: "高韧性 Zen API 反代网关，集成配额预检、心跳保活与账号级出口托管。",
    summary:
      "面向代码模型服务的高可靠协议适配网关，原生结合 TetherPool Mode B 出口池与空闲看门狗，处理流式长连接超时与地域限制。",
    highlights: [
      "TetherPool 账号级粘性出口隔离，降低共享出口触发的风控概率",
      "支持空闲超时保护、配额预检拦截与协议多模态能力自适应",
      "GHCR 自动镜像发布与完整安全声明（SECURITY.md）",
    ],
    stack: ["Python", "FastAPI", "Docker", "TetherPool"],
    repoUrl: "https://github.com/dengyie/opencode2api",
    statusLabel: "公开仓库 · CI 发布",
  },
  {
    id: "zcode2api",
    brand: "ZCode2API",
    slug: "zcode2api",
    domain: "ai-gateway",
    access: "oss",
    icon: "code",
    tagline: "Anthropic 与 OpenAI 双协议无损流式转译网关及桌面硬件指纹注入层。",
    summary:
      "实现 Anthropic Messages 与 OpenAI Chat Completions 流式 Tool Call 双向无损转译，内置桌面 SKU 指纹仿真与并发控制调度。",
    highlights: [
      "精准维护流式 Tool Use 分片状态机与 SSE 心跳保活",
      "跨平台硬件指纹仿真与粘性会话调度，提升多号池稳定性",
      "与上游网关健康探测协同，异常时毫秒级平滑摘除与重绑",
    ],
    stack: ["Python", "FastAPI", "HTTPX", "SSE"],
    repoUrl: "https://github.com/dengyie/zcode2api",
    statusLabel: "开源网关",
  },
  {
    id: "cline2api",
    brand: "Cline2API",
    slug: "cline2api",
    domain: "ai-gateway",
    access: "oss",
    icon: "sliders",
    tagline: "集成 TetherPool 粘性出口与独立设备指纹隔离的多账号调度反代。",
    summary:
      "针对多账号池场景深度改造的反代网关，结合每账号独立 X-Machine-Id 指纹、429 智能冷却退避与静态 API Key 持久化。",
    highlights: [
      "TetherPool 参数化粘性出口，杜绝账号与出口 IP 跨绑污染",
      "429 速率限制细粒度冷却窗与自动 Rebind 换绑自愈",
      "轻量持久存储重启自动恢复，零手工干预接入生产池",
    ],
    stack: ["Python", "FastAPI", "HTTPX", "TetherPool"],
    repoUrl: "https://github.com/dengyie/cline2api",
    statusLabel: "开源二开",
  },
  {
    id: "grok2api",
    brand: "Grok2API",
    slug: "grok2api",
    domain: "ai-gateway",
    access: "oss",
    icon: "image",
    tagline: "面向多模态对话、图像生成与 Sora 视频任务流的高并发适配网关。",
    summary:
      "实现 Web SSO 号池均衡绑定、节点故障 45s 自动迁出与 60s 恢复回流，统一暴露 OpenAI 兼容文本、生图与异步视频接口。",
    highlights: [
      "读写分离分层存储与定期快照机制，避免并发锁阻塞",
      "按双栈出口跃迁告警与精确健康回传，杜绝慢响应误杀健康节点",
      "原生支持图生图编辑路由与异步任务轮询信封",
    ],
    stack: ["Go", "SQLite", "Multi-Modal", "WARP Pool"],
    repoUrl: "https://github.com/dengyie/grok2api",
    statusLabel: "媒体网关核心",
  },
  {
    id: "gemini2api",
    brand: "Gemini2API",
    slug: "gemini2api",
    domain: "ai-gateway",
    access: "oss",
    icon: "sparkles",
    tagline: "全自研网页端多模态协议适配网关，原生内置账号级代理三元组隔离。",
    summary:
      "从零实现的异步协议网关，支持动态模型发现、@think 推理档位路由以及每账号独立的 curl_cffi 会话与出口防风暴守卫。",
    highlights: [
      "1 账号 1 粘性出口 IP 绑定与单出口账号上限守卫",
      "支持推理档位后缀透明映射与心跳自动模型发现",
      "130+ 纯函数与 ASGI 集成测试用例全覆盖",
    ],
    stack: ["Python", "curl_cffi", "ASGI", "Pytest"],
    statusLabel: "自研核心",
  },
  {
    id: "muse2api",
    brand: "Muse2API",
    slug: "muse2api",
    domain: "ai-gateway",
    access: "service",
    icon: "play",
    tagline: "面向媒体创作节点的 OpenAI 兼容视频与图像桥接容器网关。",
    summary:
      "将多模态视频与图像任务接入统一 API 网关调度体系，支持异步媒体轮询、白名单鉴权与账号出口隧道绑定。",
    highlights: [
      "标准化的 /v1/videos 创建、轮询与 /v1/media 直取契约",
      "独立容器化封装与管理端账号池状态监控",
      "无缝对接主网关按次计费与渠道健康巡检",
    ],
    stack: ["Docker", "Python", "Video API", "Tunnel"],
    statusLabel: "生产运行中",
  },

  // ── 3. One Productivity Suite ──
  {
    id: "one-image",
    brand: "OneImage",
    slug: "one-image",
    domain: "one-suite",
    access: "public",
    icon: "image",
    logoUrl: "/icons/projects/one-image.png",
    tagline: "Local-First 浏览器端图像工作台：MI-GAN 本地修复、水印消除与多图工作集。",
    summary:
      "在浏览器内通过 WebAssembly / WebGPU 运行本地图像修补算法，兼顾像素级保真路由（古典扩散、磨砂、像素打码与 MI-GAN）、多图独立历史树与云端同步。",
    highlights: [
      "掩膜自动收紧与三重门限检测，确保非水印主体像素逐位不变",
      "多图独立历史树与原图会话级对比，支持 5%–3200% 统一视口缩放",
      "390+ 单元测试全绿覆盖，零外部传图即可完成端侧擦除",
    ],
    stack: ["React", "TypeScript", "ONNX Runtime", "Canvas"],
    liveUrl: "https://image.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/oneimage",
    statusLabel: "公开工作台",
  },
  {
    id: "one-video",
    brand: "OneVideo",
    slug: "one-video",
    domain: "one-suite",
    access: "oss",
    featured: true,
    icon: "play",
    tagline: "11 级有限状态机驱动的旁白数据解说与品牌宣传视频全自动流水线。",
    summary:
      "将文案调研、Fact ID 事实溯源、字级 TTS 时间戳、Remotion 声明式 2.5D 动效、-16 LUFS 响度规整与自动视觉审片整合为可门控 CLI 与 Skill。",
    highlights: [
      "强制事实溯源门禁与 3.5–6.2 音节/秒韵律节奏校验",
      "支持音乐重拍卡点吸附、深度定焦转场与多版本联系表审片",
      "Remotion 4 + FFmpeg 广播级音频响度与多轨道自动化合成",
    ],
    stack: ["Node.js", "Remotion 4", "FFmpeg", "TTS"],
    liveUrl: "https://vedio.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/OneVideo",
    statusLabel: "公开仓 + 渲染站",
  },
  {
    id: "one-mail",
    brand: "OneMail",
    slug: "one-mail",
    domain: "one-suite",
    access: "service",
    icon: "mail",
    logoUrl: "/icons/projects/one-mail.png",
    tagline: "基于边缘网络与 IMAP IDLE 聚合器的统一收发信箱与秒级验证码中枢。",
    summary:
      "将私有域名路由邮箱与外部 Gmail / Outlook 账号统一聚合至单一控制台，提供高精度验证码提取胶囊、Passkey 免密登录与幂等发信工作台。",
    highlights: [
      "Cloudflare Workers + D1 边缘读预算门控与写入豁免架构",
      "支持 Gmail 线程恢复回信、SMTP 改道与发信幂等去重",
      "Vue 3 前端集成 FIDO2 WebAuthn 生物认证与 AI 邮件摘要",
    ],
    stack: ["Vue 3", "Cloudflare Workers", "D1", "TypeScript"],
    liveUrl: "https://inbox.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/one-mail",
    statusLabel: "生产在线",
  },
  {
    id: "content-provenance",
    brand: "ContentProvenance",
    slug: "content-provenance",
    domain: "one-suite",
    access: "service",
    icon: "eye",
    tagline: "轻量级内容溯源与数字凭证验证网关（C2PA / SynthID / 元数据核验）。",
    summary:
      "作为 OneImage 生态独立剥离的验证网关，提供上传强校验、日配额 Fail-Closed 保护与异步 30s 超时守卫，支持图像来源指纹核验。",
    highlights: [
      "启动期配置强校验与未触达上游请求自动配额回退",
      "上传大小与上游并发双上限保护，防止资源滥用",
      "与端侧图像工作台解耦部署，独立响应公网查询请求",
    ],
    stack: ["TypeScript", "Node.js", "C2PA", "Security"],
    liveUrl: "https://provenance.mangoqwq.com",
    statusLabel: "在线网关",
  },

  // ── 4. Security, Desktop & Frontend Infra ──
  {
    id: "awesome-ui",
    brand: "AwesomeUI",
    slug: "awesome-ui",
    domain: "apps-security",
    access: "public",
    featured: true,
    icon: "layout-grid",
    tagline: "v3.19.0 单文件、零黑盒 AI 原生组件库：284 个组件条目跨 React / Vue 3 / Vanilla。",
    summary:
      "涵盖 AI 对话、RAG 引文、Agent 运维、计费、Liquid Glass 材质、交互图表的 852 份跨端源码，配套全字段检索 CLI、llms.txt 与 1,077 项回归测试。",
    highlights: [
      "三端 API 严格对齐，仓库根目录零 npm 运行依赖，即拷即用",
      "15 互斥主分类 + 43 分面标签体系与自动化账本一致性门禁",
      "配套 awesome-ui-kit Skill，规范化约束视觉材质与 Playwright 四象限验收",
    ],
    stack: ["React", "Vue 3", "Web Components", "Tailwind"],
    liveUrl: "https://awesome-ui.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/awesome-ui",
    statusLabel: "v3.19.0 · 284x3",
  },
  {
    id: "2fa-hub",
    brand: "2FAHub",
    slug: "2fa-hub",
    domain: "apps-security",
    access: "service",
    icon: "shield",
    logoUrl: "/icons/projects/2fa-hub.png",
    tagline: "零依赖 Node 24 服务端与加密同步双模式 2FA 验证码保险库及机器出码 API。",
    summary:
      "支持云端加密同步与纯浏览器本地离线双模式，提供 code / read / manage 三级权限隔离的 Agent Machine API v1，严格隔离密钥永不对外回传。",
    highlights: [
      "服务端基于 Node 24 原生 node:sqlite 与 crypto 构建，零外部运行时依赖",
      "内置 jsQR 二维码识别与实时 TOTP / HOTP 倒计时出码视图",
      "Machine API 为自动化工作流与 LockKey 密码库提供受控临时取码",
    ],
    stack: ["Node 24", "Vue 3", "SQLite", "AGPL-3.0"],
    liveUrl: "https://2fa.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/2fa-hub",
    statusLabel: "AGPL-3.0 · 在线",
  },
  {
    id: "lockkey",
    brand: "LockKey",
    slug: "lockkey",
    domain: "apps-security",
    access: "service",
    icon: "key",
    tagline: "端到端零知识加密密码管理器，与 2FAHub 强解耦的跨端保险库。",
    summary:
      "客户端使用 Argon2id 与 HKDF 派生密钥完成本地加解密，服务端零知明文内容；引入修订版本乐观锁与三向合并机制，并与 2FAHub 分离管理动态口令。",
    highlights: [
      "客户端零知识密码学原语，服务端数据库仅落盘密文记录",
      "2FA 仅关联 entryId 动态取码，绝不在密码库留存明文 TOTP Secret",
      "覆盖 Web 控制台、MV3 浏览器扩展与 Tauri 跨平台桌面规划",
    ],
    stack: ["TypeScript", "WebCrypto", "Argon2id", "Fastify"],
    liveUrl: "https://lockkey.mangoqwq.com",
    statusLabel: "零知识架构",
  },
  {
    id: "tetherly",
    brand: "Tetherly",
    slug: "tetherly",
    domain: "apps-security",
    access: "oss",
    icon: "smartphone",
    tagline: "LAN 优先跨端互联套件：剪贴板同步、键鼠映射、远程控制与文件续传。",
    summary:
      "基于 Tauri + Rust 构建的轻量设备互联工具，覆盖 macOS / Windows / Android，集成 SPAKE2 二维码安全配对、TREC 桌面控制与断点校验传输。",
    highlights: [
      "局域网直连优先，配合安全 Relay TLS 通道应对跨网段协同",
      "支持跨设备剪贴板、通知桥接（ANCS）与低延迟键鼠流转",
      "QR 扫码加密配对与细粒度设备授权管理",
    ],
    stack: ["Rust", "Tauri", "TypeScript", "SPAKE2"],
    repoUrl: "https://github.com/dengyie/tetherly",
    statusLabel: "v0.6.13 发布",
  },
  {
    id: "pan-router",
    brand: "PanRouter",
    slug: "pan-router",
    domain: "apps-security",
    access: "service",
    icon: "download",
    tagline: "网盘分享直链聚合路由服务端与多平台桌面客户端，智能择路 302 / 流式传输。",
    summary:
      "统一聚合多类网盘分享链接解析与设备历史同步，根据客户端约束与文件特征在 302 重定向、aria2 调度与流式代理间智能分流。",
    highlights: [
      "Go + SQLite WAL 纯静态单二进制服务端，内置空壳快照写保护自愈",
      "配套原生桌面端（v0.1.11），提供完整文件树浏览与直链一键复制",
      "支持跨设备不透明历史记录 LWW 增量同步",
    ],
    stack: ["Go", "chi", "SQLite WAL", "Desktop"],
    liveUrl: "https://pan.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/pan-router",
    statusLabel: "生产与桌面版",
  },
  {
    id: "download-hub",
    brand: "DownloadHub",
    slug: "download-hub",
    domain: "apps-security",
    access: "service",
    icon: "paperclip",
    tagline: "数字资产与内部工具镜像分发门户，支持凭证校验与只读镜像投递。",
    summary:
      "前后端分离的资源与二进制镜像分发平台，承载三端客户端安装包、SHA-256 校验清单与自动化运维工具包分发。",
    highlights: [
      "Go 纯 API 服务与独立静态 UI 分离架构，支持访问验证护栏",
      "配合 SHA256SUMS 校验矩阵，保障跨节点脚本与二进制投递一致性",
      "v1.0.0 已开源发布并接入边缘缓存分发",
    ],
    stack: ["Go", "Nginx", "SHA-256", "Static UI"],
    liveUrl: "https://download.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/DownloadHub",
    statusLabel: "v1.0.0 开源",
  },
  {
    id: "picbed",
    brand: "PicBed",
    slug: "picbed",
    domain: "apps-security",
    access: "service",
    icon: "upload",
    tagline: "基于聚合存储池的内容寻址无状态图床网关（SHA-256 自动去重与永久直链）。",
    summary:
      "极简 Go 容器网关（常驻 RSS 仅约 2 MiB），上传即按内容哈希落盘归档，访问通过 302 现签动态直链返回，天然同图去重且 URL 永久稳定。",
    highlights: [
      "内容寻址路径规范化，重复上传零额外空间消耗",
      "无本地存储状态，横向迁机或重建容器零历史包袱",
      "Token 鉴权写入 + 公开只读高速分发分离",
    ],
    stack: ["Go", "Docker", "Content-Addressable", "Storage"],
    liveUrl: "https://pic.mangoqwq.com",
    statusLabel: "在线运行",
  },
  {
    id: "mango-drive",
    brand: "MangoDrive",
    slug: "google-drive-sync",
    domain: "apps-security",
    access: "service",
    icon: "layers",
    tagline: "多云盘加密联合存储池与 REST API 服务化底座。",
    summary:
      "通过 Rclone Union + Crypt + OpenList 构建 AES-256 加密联合存储层，对外提供统一应用账号矩阵、WebDAV 与标准化上传校验 API。",
    highlights: [
      "透明端到端加密池，统一调度多份异构云存储空间",
      "为 AwesomeUI 素材库、AgentFleet 对话归档与 PicBed 提供底层存储",
      "分权应用账号隔离，严格管控业务方读写沙盒边界",
    ],
    stack: ["Rclone", "OpenList", "Crypt", "REST API"],
    liveUrl: "https://drive.mangoqwq.com",
    statusLabel: "基础设施底座",
  },

  // ── 5. Automation & Client Engineering ──
  {
    id: "automation-kit",
    brand: "AutomationKit",
    slug: "automation-kit",
    domain: "automation",
    access: "oss",
    icon: "terminal",
    tagline: "PyPI 已上架的可编排自动化运行底座：统一 WorkflowRuntime 与无障碍语义蒸馏。",
    summary:
      "抽象浏览器与移动端的自动化原语与 Provider 熔断治理（ProviderHealthBook），提供声明式 YAML 流水线、复合选择器与并行设备烟测能力。",
    highlights: [
      "dengyie-automation-kit 已正式上架 PyPI（0.6.1），支持 OIDC 可信发布",
      "语义快照蒸馏（distill_snapshot）与温缓存引用，显著压缩 Agent 上下文消耗",
      "统一承载点评与大麦等多端自动化业务应用插件",
    ],
    stack: ["Python", "PyPI", "Workflow", "Playwright"],
    repoUrl: "https://github.com/dengyie/automation-kit",
    statusLabel: "PyPI v0.6.1",
  },
  {
    id: "phone-playwright",
    brand: "PhonePlaywright",
    slug: "phone-playwright",
    domain: "automation",
    access: "oss",
    icon: "smartphone",
    tagline: "Playwright 风格的 Android 真机与云手机驱动引擎，支持 WebView CDP 穿透。",
    summary:
      "借鉴 Playwright 惰性定位器与可交互性状态机，在移动端实现三阶贝塞尔生物力学手势、Set-of-Mark 视觉锚定、中文剪贴板注入自愈与 trace.zip 时序录制。",
    highlights: [
      "弱网自适应截屏阶梯超时与温热无障碍树缓存加速派发",
      "混合 WebView 抽象套接字 CDP 穿透，一套 API 打通原生与 H5",
      "作为独立子树并入 AwesomeSkills，80+ 单元测试与 Mypy 严检全绿",
    ],
    stack: ["Python", "ADB", "CDP", "Mypy"],
    repoUrl: "https://github.com/dengyie/awesome-skills",
    statusLabel: "80+ Tests Green",
  },
  {
    id: "slidex",
    brand: "SlideX",
    slug: "slidex",
    domain: "automation",
    access: "oss",
    icon: "sliders",
    tagline: "融合 OpenCV 特征识别与物理拟真贝塞尔滑行轨迹的人机验证求解服务。",
    summary:
      "支持主备双节点热备部署与多形态验证码自动路由（滑块拼图 / 刻度条 / Turnstile 辅助），内置轨迹历史回放与严格产物保留治理。",
    highlights: [
      "OpenCV 边缘缺口检测结合真实物理加速度与微抖动轨迹仿真",
      "主备热备架构与产物生命周期自动归档清理",
      "标准 HTTP + 控制票接口，无缝对接 AutomationKit 与注册流水线",
    ],
    stack: ["Python", "OpenCV", "CDP", "FastAPI"],
    repoUrl: "https://github.com/dengyie/slidex",
    statusLabel: "v0.16.20 双活",
  },
  {
    id: "social-hub",
    brand: "SocialHub",
    slug: "social-hub",
    domain: "automation",
    access: "service",
    icon: "send",
    tagline: "支持 11 个内容平台的双通道一键扇出社媒自动发布与排程中台。",
    summary:
      "结合官方 API 通道与隔离 Profile CDP 通道实现多平台图文视频分发，具备发布排程限频、Canary 选择器探活与持久化任务队列。",
    highlights: [
      "API 与隔离 Chrome Profile 双通道协同，互不干扰浏览器常态会话",
      "一次编辑向 11 个主流内容平台异步扇出并记录完整回执",
      "内置选择器 Doctor 自检，提前预警上游页面改版",
    ],
    stack: ["FastAPI", "Vue 3", "Playwright", "SQLite"],
    liveUrl: "https://social.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/social-hub",
    statusLabel: "AGPL-3.0 · 在线",
  },
  {
    id: "daily-checkin",
    brand: "DailyCheckin",
    slug: "daily-checkin",
    domain: "automation",
    access: "service",
    icon: "calendar",
    tagline: "声明式配置驱动的多站点自动化签到与账号额度巡检工作台。",
    summary:
      "采用站点声明式 YAML 注册与独立适配器架构，稳定管理 130+ 站点的定时签到、Cookie 状态保活、验证码自动转交与结果可视化看板。",
    highlights: [
      "声明式配置新增站点零手写爬虫，标准 NewAPI / SSO 流自动解析",
      "结合 CDP 只读挂载与加密凭据隔离，兼容动态风控挑战",
      "Web 状态面板实时汇总每日执行流水与余额变动趋势",
    ],
    stack: ["Python", "FastAPI", "Playwright", "YAML"],
    liveUrl: "https://check.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/daily-checkin",
    statusLabel: "130+ 站点接入",
  },
  {
    id: "autonexus",
    brand: "AutoNexus",
    slug: "autonexus",
    domain: "automation",
    access: "service",
    icon: "activity",
    tagline: "分布式自动化任务集群大盘、进程看门狗与实时执行遥测中枢。",
    summary:
      "集中观测各云主机与执行器的健康状态、任务日志流与调度队列，提供三态 Readiness 自检与边缘缓存清洗治理。",
    highlights: [
      "统一汇聚分布式自动化工作节点的运行态与告警事件",
      "令牌护栏隔离外部访问，内部节点通过轻量心跳汇报状态",
      "联动进程托管与静态大盘页面实现快速排障定位",
    ],
    stack: ["Python", "Monitoring", "Systemd", "Web UI"],
    liveUrl: "https://monitor.mangoqwq.com",
    statusLabel: "集群监控",
  },
  {
    id: "web-qq",
    brand: "WebQQ",
    slug: "web-qq",
    domain: "automation",
    access: "service",
    icon: "bell",
    tagline: "基于 NapCat 与 OneBot 协议的实时消息通知与自动化交互机器人平台。",
    summary:
      "承载日常服务异常告警、定时健康提醒、群管策略与自动化查询交互，为站群运维与自动化流水线提供即时消息触达通道。",
    highlights: [
      "标准化 OneBot v11 / WebSocket 事件总线，毫秒级消息触发",
      "全自动化健康提醒与群内高频查询命令路由",
      "多连接器隧道保障长连接高可用与断线重连",
    ],
    stack: ["NapCat", "OneBot", "Node.js", "Docker"],
    liveUrl: "https://qq.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/WebQQ",
    statusLabel: "在线运行",
  },
  {
    id: "ai-register",
    brand: "AIRegister",
    slug: "ai-register",
    domain: "automation",
    access: "service",
    icon: "user",
    tagline: "分层管道化账号接入引擎，联动域名邮箱收码与出口代理轮换。",
    summary:
      "将契约定义、Catch-All 邮件读取、滑块挑战求解、代理出口分配与号池落库解耦为标准管道层，实现全链路可审计的自动化注册编排。",
    highlights: [
      "contracts -> email -> providers -> verify -> sink 六层解耦架构",
      "直连 OneMail 统一收信接口与 SlideX 视觉验证求解",
      "收据链幂等验证，免疫假成功状态写脏号池",
    ],
    stack: ["Python", "Pipeline", "OneMail", "SlideX"],
    liveUrl: "https://register.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/ai-register",
    statusLabel: "分级框架",
  },

  // ── 6. Sites, Network & Creative Apps ──
  {
    id: "mango-share",
    brand: "MangoShare",
    slug: "mango-share",
    domain: "infra-games",
    access: "public",
    icon: "credit-card",
    tagline: "面向数字游民与开发者的综合出海资源枢纽：270+ 加密卡、保号 SIM 与公益节点。",
    summary:
      "基于 React + Tailwind + AwesomeUI 打造的高密度信息检索与对照站，收录加密货币 U 卡、全球低月租 SIM/eSIM、信用卡、开发者免费额度与实时 AI 公益站延迟探测。",
    highlights: [
      "与主 API 网关动态拓扑联动，实时汇总 160+ 上游公益站点可用状态",
      "DOM 分批流式渲染 + content-visibility 优化与 SVG 卡面安全生成",
      "独立 Go + SQLite 账户后端支持跨设备服务清单云同步",
    ],
    stack: ["React", "TypeScript", "Go", "AwesomeUI"],
    liveUrl: "https://share.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/mangoshare",
    statusLabel: "公开门户",
  },
  {
    id: "little-lighthouse",
    brand: "LittleLighthouse",
    slug: "little-lighthouse",
    domain: "infra-games",
    access: "public",
    icon: "book-open",
    tagline: "个人技术博客与工程复盘笔记：聚焦自动化、边缘网络、AI 工程与前端实践。",
    summary:
      "基于 Astro 构建的零冗余静态技术博客，沉淀从知识库文档治理、GitHub CDN 缓存破解到前端架构加固的一手实战文章，提供 RSS 与站点地图订阅。",
    highlights: [
      "纯静态零客户端多余 JS 渲染，兼顾极速首屏与完整全文 RSS 输出",
      "统一并入主站群 CI 构建流水线，每日随最新文章自动刷新归档",
      "收录多篇可复用的生产级排障方法论与架构经验",
    ],
    stack: ["Astro", "TypeScript", "RSS", "Markdown"],
    liveUrl: "https://share.mangoqwq.com/blog/",
    statusLabel: "技术博客",
  },
  {
    id: "mango-hub",
    brand: "MangoHub",
    slug: "mango-hub",
    domain: "infra-games",
    access: "service",
    icon: "monitor",
    logoUrl: "/icons/projects/mango-hub.png",
    tagline: "全球节点实时监控与算力遥测仪表盘，统一纳管 30+ 跨洲服务器与终端。",
    summary:
      "基于 Komari 深度定制监控内核与主题前端，实时观测跨云主机 CPU、内存、带宽与在线状态，通过轻量化探针与防互踢守护机制保持长期稳定上报。",
    highlights: [
      "统一纳管多云轻量实例与边缘节点，实时呈现网络拓扑与资源水位",
      "优化高频连接与索引结构，消除高并发上报下的库锁与重复重连风暴",
      "配合热覆盖主题工程实现亮暗双模玻璃看板展示",
    ],
    stack: ["Go", "Gin", "WebSocket", "Komari"],
    liveUrl: "https://vps.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/mango-hub",
    statusLabel: "30+ 节点在线",
  },
  {
    id: "mango-arcade",
    brand: "MangoArcade",
    slug: "mango-games",
    domain: "infra-games",
    access: "public",
    icon: "sparkles",
    tagline: "极简轻量网页游戏导航大厅与内置离线小游戏沉浸式 Play Shell。",
    summary:
      "聚合自研网页游戏与多规格轻量 H5 作品，自带纯原生 Canvas 经典 2048、高清矢量封面与无感秒开游玩体验。",
    highlights: [
      "零重型框架依赖，纯原生 HTML5 / CSS / JS 构建即点即玩",
      "配置驱动游戏目录（games.json）与沉浸式自适应窗口壳层",
      "配备独立只读健康巡检定时任务保障高可用响应",
    ],
    stack: ["HTML5", "Canvas", "Vanilla JS", "SVG"],
    liveUrl: "https://game.mangoqwq.com",
    statusLabel: "公开游玩",
  },
  {
    id: "achroma",
    brand: "Achroma",
    slug: "pixel-knight",
    domain: "infra-games",
    access: "public",
    icon: "star",
    tagline: "像素风肉鸽地牢射击游戏：原生 Canvas 双通道渲染与 Web Audio 程序化音效。",
    summary:
      "二改优化后的纯浏览器可玩肉鸽像素射击游戏，通过程序化 Sprite 与动态音轨清单实现零外部重资产依赖的流畅动作体验。",
    highlights: [
      "全程序化 Web Audio 音效合成与动态音乐清单热加载",
      "双通道 Canvas 像素渲染管线，高帧率兼容桌面与移动端浏览器",
      "纯静态边缘分发，秒级冷启动直达主菜单",
    ],
    stack: ["Canvas 2D", "Web Audio", "JavaScript", "Roguelike"],
    liveUrl: "https://achroma.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/pixel-knight",
    statusLabel: "公开游玩",
  },
  {
    id: "schwab-trader",
    brand: "SchwabTraderHub",
    slug: "schwab-trader",
    domain: "infra-games",
    access: "service",
    icon: "trending-up",
    tagline: "五市场量化与纸面交易中枢（美/港/日/A股/Crypto），集成风控引擎与 AI MCP 管控。",
    summary:
      "FastAPI + Vite SPA 构建的跨市场交易控制台，打通 Alpaca Paper、Coinbase L2 深史行情、多币种虚拟撮合、条件单触发器以及带 Kill Switch 的 AI 管控层。",
    highlights: [
      "覆盖 US / HK / JP / CN / 24/7 CRYPTO 五市场统一路由与汇率换算",
      "7 层风控检查、三态熔断器与 HITL 人工审批护栏保障模拟盘安全",
      "开放 AgentKey 与 MCP 接口，支持辅助行情分析与条件单观测",
    ],
    stack: ["FastAPI", "React", "TypeScript", "MCP"],
    liveUrl: "https://trader.mangoqwq.com",
    statusLabel: "prod_audit 59/59",
  },
  {
    id: "mihomo-suite",
    brand: "MihomoSuite",
    slug: "mihomo-suite",
    domain: "infra-games",
    access: "service",
    icon: "sliders",
    tagline: "自建多内核网络路由控制面与 ?fmt= 订阅转换分发套件。",
    summary:
      "统一后端订阅生成引擎与可视化控制面板，支持 Clash、Sing-Box、Surge、Quantumult X 与 URI 多格式转换及可用性探测过滤。",
    highlights: [
      "按区域策略组自动归类并剔除探活不可达节点",
      "单令牌动态格式转译与完整流量/到期头信息对齐",
      "全面覆盖桌面与移动客户端配置文件自适应生成",
    ],
    stack: ["Python", "Mihomo", "Sing-Box", "Web UI"],
    liveUrl: "https://clash.mangoqwq.com",
    repoUrl: "https://github.com/dengyie/mihomo-suite",
    statusLabel: "开源网关套件",
  },
  {
    id: "tether-pool",
    brand: "TetherPool",
    slug: "tether-pool",
    domain: "infra-games",
    access: "oss",
    icon: "globe",
    tagline: "基于 Mesh 组网的全局双栈出口池内核，支持账号级粘性绑定与自动换绑。",
    summary:
      "单进程高密度异步代理核心 + 双桥接架构，为上层反代网关与自动化任务提供上千条健康出口的实时探活、冷热分库与零冲突分配。",
    highlights: [
      "单进程内存与 FD 深度治理，支持上千双栈出口并行探测",
      "Mode A 参数化出口与 Mode B 账号级托管双模式接入",
      "故障节点自动迁出与健康恢复平滑回流",
    ],
    stack: ["Python", "Asyncio", "SOCKS5", "Dual-Stack"],
    statusLabel: "核心网络引擎",
  },
  {
    id: "render-engine",
    brand: "RenderEngine",
    slug: "render-engine",
    domain: "infra-games",
    access: "oss",
    icon: "layers",
    tagline: "轻量级容器网格与反向代理运行时模板，赋能无公网环境一键入网。",
    summary:
      "将 Caddy 反代、EasyTier P2P 虚拟组网与自动化保活封装为标准 Docker / Blueprint 模版，开箱即用构建安全隔离的个人云端运行时。",
    highlights: [
      "无需公网入站端口即可实现多节点加密网格直连与 Web 终端访问",
      "标准 Dockerfile + render.yaml 声明式部署规范",
      "配套完整生命周期运维 Skill 指导从零部署",
    ],
    stack: ["Docker", "Caddy", "EasyTier", "Shell"],
    repoUrl: "https://github.com/dengyie/render-engine",
    statusLabel: "开源模板",
  },
  {
    id: "cf-doh",
    brand: "CloudflareDoH",
    slug: "cf-doh",
    domain: "infra-games",
    access: "service",
    icon: "shield",
    tagline: "基于 Cloudflare Workers 的 RFC 8484 DNS-over-HTTPS 智能分流解析器。",
    summary:
      "在边缘节点实现国内外上游智能分组、ECS 地理优化与并发 Failover 解析，避免跨区解析污染并全天候稳定响应标准 DoH 请求。",
    highlights: [
      "并发上游探测与毫秒级 Failover 切换，兼顾隐私与解析速度",
      "纯边缘 Serverless 运行，近零维护成本",
      "稳定支撑全站群服务端与终端加密 DNS 解析",
    ],
    stack: ["Cloudflare Workers", "TypeScript", "RFC 8484", "DNS"],
    liveUrl: "https://doh.mangoqwq.com/doh",
    repoUrl: "https://github.com/dengyie/cf-doh",
    statusLabel: "边缘 DoH 解析",
  },
  {
    id: "mango-miners",
    brand: "MangoMiners",
    slug: "mango-miners",
    domain: "infra-games",
    access: "oss",
    icon: "cpu",
    tagline: "跨多端自适应功耗调度器与分布式计算节点保活套件。",
    summary:
      "针对多平台计算设备设计的自适应功率与空闲策略控制器，结合加密隧道与自动化一键接入脚本，实现无人值守下的温控与负载均衡。",
    highlights: [
      "IdleEco 人在用自动降档与 GPU 功耗锁频保护策略",
      "跨多云主机标准化部署与健康探针联动",
      "全量 SHA-256 校验分发与一键回滚机制",
    ],
    stack: ["Shell", "Python", "Systemd", "TLS"],
    statusLabel: "跨端调度套件",
  },
  {
    id: "dengyie-tech",
    brand: "DengyieTech",
    slug: "dengyie-tech",
    domain: "infra-games",
    access: "public",
    icon: "home",
    tagline: "藤烨科技工作室官方门户：展示企业级 AI Agent 与前沿全栈工程服务能力。",
    summary:
      "与个人主页职能分离的独立企业级展示站点，零外部重依赖构建，托管于全球边缘静态网络。",
    highlights: [
      "独立品牌视觉规范，专注高可用 Agent 系统与全栈定制工程咨询",
      "边缘静态分发与严格安全响应头配置",
      "与个人开源门户双向互链，清晰区隔商务合作与个人作品",
    ],
    stack: ["HTML", "CSS", "Cloudflare Pages", "Security Headers"],
    liveUrl: "https://dengyie.tech",
    statusLabel: "工作室官网",
  },
];

export const VISIBLE_PROJECTS = PROJECTS.filter((p) => !p.hidden);

export function getProjectsByDomain(domain: DomainId | "all"): ProjectItem[] {
  if (domain === "all") return VISIBLE_PROJECTS;
  return VISIBLE_PROJECTS.filter((p) => p.domain === domain);
}

export function getDomainLabel(domain: DomainId): string {
  return DOMAIN_LIST.find((d) => d.id === domain)?.label ?? domain;
}
