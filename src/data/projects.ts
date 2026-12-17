export type ProjectCategory = "AI & API" | "Infra" | "Web" | "Tools";

export type RegionGroup =
  | "East Asia"
  | "Southeast & South Asia"
  | "Europe"
  | "North America";

export type RegionHubId =
  | "shanghai"
  | "tokyo"
  | "singapore"
  | "hong-kong"
  | "frankfurt"
  | "us-west";

export type WeatherKind = "mist" | "cloudy" | "rain" | "breeze";

export type PinColor = "vermilion" | "cobalt" | "gold";

export type ServiceHealth = "healthy" | "degraded" | "offline";

export function resolveSemanticPinColor(
  pinColor: PinColor,
  health: ServiceHealth = "healthy"
): PinColor {
  if (health === "degraded" || health === "offline") return "vermilion";
  return pinColor === "vermilion" ? "cobalt" : pinColor;
}

export function getPinCssVar(
  pinColor: PinColor,
  health: ServiceHealth = "healthy"
): string {
  const resolved = resolveSemanticPinColor(pinColor, health);
  if (resolved === "vermilion") return "var(--atlas-vermilion)";
  if (resolved === "gold") return "var(--atlas-gold)";
  return "var(--atlas-cobalt)";
}

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface RegionHub {
  id: RegionHubId;
  name: string;
  label: string;
  coordinates: GeoCoordinates;
  pinColor: Exclude<PinColor, "gold">;
  health?: ServiceHealth;
  weatherKind: WeatherKind;
  weatherLabel: string;
  tempC: number;
  highC: number;
  lowC: number;
  landmark: RegionHubId;
}

export interface ProjectItem {
  id: string;
  index: string;
  name: string;
  englishName: string;
  shortTag: string;
  subtitle: string;
  description: string;
  category: ProjectCategory;
  region: string;
  regionGroup: RegionGroup;
  regionHub: RegionHubId;
  coordinates: GeoCoordinates;
  featured: boolean;
  statusLabel: string;
  metricLine: string;
  ctaLabel: string;
  url: string;
  repo: string;
  tags: string[];
  pinColor: PinColor;
  health?: ServiceHealth;
  stars?: number;
  architectureHighlights?: string[];
  connections?: string[];
}

export const PROJECT_CATEGORIES: readonly ("All" | ProjectCategory)[] = [
  "All",
  "AI & API",
  "Infra",
  "Web",
  "Tools",
];

export const PROJECT_REGION_GROUPS: readonly ("All Regions" | RegionGroup)[] = [
  "All Regions",
  "East Asia",
  "Southeast & South Asia",
  "Europe",
  "North America",
];

export const REGION_HUBS: RegionHub[] = [
  {
    id: "shanghai",
    name: "SHANGHAI",
    label: "Shanghai · East China",
    coordinates: { lat: 31.2304, lng: 121.4737 },
    pinColor: "cobalt",
    health: "healthy",
    weatherKind: "mist",
    weatherLabel: "Ink Mist",
    tempC: 16,
    highC: 19,
    lowC: 11,
    landmark: "shanghai",
  },
  {
    id: "tokyo",
    name: "TOKYO",
    label: "Tokyo · Edge APAC",
    coordinates: { lat: 35.6762, lng: 139.6503 },
    pinColor: "cobalt",
    health: "healthy",
    weatherKind: "cloudy",
    weatherLabel: "Cloudy",
    tempC: 14,
    highC: 18,
    lowC: 10,
    landmark: "tokyo",
  },
  {
    id: "singapore",
    name: "SINGAPORE",
    label: "Singapore · SEA Hub",
    coordinates: { lat: 1.3521, lng: 103.8198 },
    pinColor: "cobalt",
    health: "healthy",
    weatherKind: "rain",
    weatherLabel: "Warm Shower",
    tempC: 29,
    highC: 31,
    lowC: 25,
    landmark: "singapore",
  },
  {
    id: "hong-kong",
    name: "HONG KONG",
    label: "Hong Kong · Mesh Core",
    coordinates: { lat: 22.3193, lng: 114.1694 },
    pinColor: "cobalt",
    health: "healthy",
    weatherKind: "breeze",
    weatherLabel: "Harbor Breeze",
    tempC: 21,
    highC: 24,
    lowC: 18,
    landmark: "hong-kong",
  },
  {
    id: "frankfurt",
    name: "FRANKFURT",
    label: "Frankfurt · EU Edge",
    coordinates: { lat: 50.1109, lng: 8.6821 },
    pinColor: "cobalt",
    health: "healthy",
    weatherKind: "cloudy",
    weatherLabel: "Overcast",
    tempC: 9,
    highC: 12,
    lowC: 5,
    landmark: "frankfurt",
  },
  {
    id: "us-west",
    name: "US-WEST",
    label: "Oregon · North America",
    coordinates: { lat: 45.5152, lng: -122.6784 },
    pinColor: "cobalt",
    health: "healthy",
    weatherKind: "rain",
    weatherLabel: "Light Rain",
    tempC: 11,
    highC: 14,
    lowC: 7,
    landmark: "us-west",
  },
];

/**
 * Desensitized Obsidian Vault project atlas (single source of truth).
 * Zero API keys, tokens, internal IPs, or private credentials are included.
 */
export const PROJECTS: ProjectItem[] = [
  {
    id: "mango-api",
    index: "01",
    name: "NewAPI 聚合站",
    englishName: "MangoApi Gateway",
    shortTag: "MangoApi · HZ",
    subtitle: "高可用智能负载均衡与多模态 LLM 协议聚合网关",
    description:
      "基于 Go 构建的统一 AI 模型网关，提供单模型粒度熔断、半开探测租约、空流零交付拦截、预算硬熔断账本与流式协议无损转译。",
    category: "AI & API",
    region: "Hangzhou / East China",
    regionGroup: "East Asia",
    regionHub: "shanghai",
    coordinates: { lat: 30.2741, lng: 120.1551 },
    featured: true,
    statusLabel: "Online",
    metricLine: "243 Channels · 182 Models",
    ctaLabel: "EXPLORE",
    url: "https://api.mangoqwq.com",
    repo: "https://github.com/dengyie/api-hub",
    tags: ["Go", "CircuitBreaker", "OpenAI/Claude", "Cloudflare"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 4,
    architectureHighlights: [
      "Per-(channel, model) 独立熔断租约，单模型故障隔离不波及同渠道其余模型",
      "首字响应看门狗、空流零交付拦截、并发上限控制与预算硬熔断账本",
      "243 渠道 / 182 模型统一入口，支持 OpenAI 与 Anthropic 流式协议无损转译",
    ],
    connections: ["agent-fleet", "zcode-hub", "cnb2api", "mango-hub"],
  },
  {
    id: "one-mail",
    index: "02",
    name: "统一邮箱网站",
    englishName: "OneMail Unified",
    shortTag: "OneMail · Edge",
    subtitle: "Cloudflare Workers 边缘路由与跨账户 IMAP/OAuth 聚合收件箱",
    description:
      "将私有域名路由邮件与外部邮箱账号统一聚合于单一控制台，提供验证码提取胶囊、Passkey 免密登录、幂等发信工作台及常驻 IDLE 推送。",
    category: "Web",
    region: "Frankfurt / CF Edge",
    regionGroup: "Europe",
    regionHub: "frankfurt",
    // TODO: 核对地区 — 后端跑在 Cloudflare Workers 全球边缘，暂标欧洲边缘代表节点
    coordinates: { lat: 50.1109, lng: 8.6821 },
    featured: true,
    statusLabel: "Online",
    metricLine: "CF Workers · D1 · IMAP IDLE",
    ctaLabel: "LAUNCH",
    url: "https://inbox.mangoqwq.com",
    repo: "https://github.com/dengyie/one-mail",
    tags: ["CF Workers", "Hono v4", "D1", "Vue 3.5", "Passkey"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 49,
    architectureHighlights: [
      "Cloudflare Workers + Hono v4 + D1 构建的 AI 原生无服务器边缘邮件中枢",
      "私有域名邮件路由与外部 IMAP IDLE 邮箱统一聚合，内置验证码智能胶囊提取",
      "支持 WebAuthn Passkey 免密登录、幂等发信工作台与中英日多语种界面",
    ],
    connections: ["agent-fleet", "2fa-hub", "mango-hub"],
  },
  {
    id: "mango-hub",
    index: "03",
    name: "VPS 全球集群",
    englishName: "MangoHub Global Mesh",
    shortTag: "MangoHub · HK",
    subtitle: "多云虚拟网格、探针遥测面板与跨区低延迟监控中枢",
    description:
      "基于虚拟对等网格与自研 Komari/MangoHub 遥测看板，统一纳管横跨东亚、新加坡、欧洲与北美的云节点矩阵与自愈流水线。",
    category: "Infra",
    region: "Hong Kong / Global Mesh",
    regionGroup: "East Asia",
    regionHub: "hong-kong",
    coordinates: { lat: 22.3193, lng: 114.1694 },
    featured: true,
    statusLabel: "Live Mesh",
    metricLine: "Global Mesh · Multi-Node",
    ctaLabel: "MONITOR",
    url: "https://vps.mangoqwq.com",
    repo: "https://github.com/dengyie/mango-hub",
    tags: ["Go 1.24", "Next.js", "Zero-Trust SSH", "Telemetry"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 1,
    architectureHighlights: [
      "Go 1.24 + Next.js 单仓高吞吐云边基础设施可观测性与指标聚合控制面",
      "零信任 SSH 舰队统一纳管，覆盖东亚、新加坡、法兰克福与北美多云节点",
      "协同 EasyTier 虚拟网格实现跨区低延迟心跳遥测与异常告警",
    ],
    connections: [
      "mango-api",
      "agent-fleet",
      "2fa-hub",
      "awesome-ui",
      "trader-hub",
      "cf-doh",
    ],
  },
  {
    id: "little-lighthouse",
    index: "04",
    name: "个人技术博客",
    englishName: "Little Lighthouse Blog",
    shortTag: "Blog · Tokyo",
    subtitle: "记录系统工程、AI Agent 架构设计与知识库治理的技术随笔集",
    description:
      "托管于边缘网络的技术写作站点，沉淀分布式网关熔断复盘、Obsidian 可检索知识工程、多模态流式协议与全栈架构实战。",
    category: "Web",
    region: "Tokyo / Edge",
    regionGroup: "East Asia",
    regionHub: "tokyo",
    // TODO: 核对地区 — 静态博客由 GitHub Pages / Cloudflare 边缘分发，暂标东京节点
    coordinates: { lat: 35.6762, lng: 139.6503 },
    featured: true,
    statusLabel: "Online",
    metricLine: "Astro · GitHub Pages · Essays",
    ctaLabel: "READ BLOG",
    url: "https://blog.mangoqwq.com",
    repo: "https://github.com/dengyie/dengyie.github.io",
    tags: ["Astro", "Obsidian", "Automation", "Architecture"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "基于 Astro 构建并经 GitHub Actions 自动部署的技术笔记与开源架构随笔站",
      "提出 Obsidian 可检索知识库速读契约（TL;DR Contract）与只读安全扫描治理",
      "系统拆解浏览器 / 移动端 / 视觉 Agent 四类自动化控制模型与缓存失效策略",
    ],
    connections: ["mango-share", "awesome-skills", "awesome-ui"],
  },
  {
    id: "agent-fleet",
    index: "05",
    name: "AgentFleet",
    englishName: "AgentFleet v6",
    shortTag: "AgentFleet · SH",
    subtitle: "跨节点零信任 AI 编程智能体统一调度、DAG 编排与远程观测控制面",
    description:
      "单二进制 Go 控制面（fleet-hub）协同受管节点纯出站签名守护进程（agf），跨服务器与工作站统一监管本地 AI 编码智能体。",
    category: "AI & API",
    region: "Shanghai",
    regionGroup: "East Asia",
    regionHub: "shanghai",
    coordinates: { lat: 31.2304, lng: 121.4737 },
    featured: false,
    statusLabel: "Running",
    metricLine: "v6 · Go Hub · Noise_XX_25519",
    ctaLabel: "OPEN HUB",
    url: "https://agent.mangoqwq.com",
    repo: "https://github.com/dengyie/agent-fleet",
    tags: ["Go", "Noise_XX_25519", "DAG", "SSE", "MCP"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 5,
    architectureHighlights: [
      "单二进制 fleet-hub 集成 SSE 实时观测流、双 SQLite 状态库、DAG 工作流引擎与只读 MCP Server",
      "内置 Go 原生加密通道（Noise_XX_25519_AESGCM_SHA256）与 4D 服务健康度监控",
      "节点侧 agf 守护进程采用纯出站 WebSocket 连接、轻量 OS 沙箱与执行前敏感凭据自动脱敏",
    ],
    connections: ["mango-api", "awesome-skills", "mango-hub", "one-mail"],
  },
  {
    id: "open-pet",
    index: "06",
    name: "OpenPet",
    englishName: "OpenPet 2.0",
    shortTag: "OpenPet · GZ",
    subtitle: "双轨 Live2D 骨骼绑定与分布式网格推理桌面交互伴侣",
    description:
      "支持 Live2D 与 Spine 导入、GPU 辅助骨架渲染及远程网格 Sidecar 推理的跨平台开源桌面伴侣。",
    category: "AI & API",
    region: "Guangzhou",
    regionGroup: "East Asia",
    regionHub: "shanghai",
    coordinates: { lat: 23.1291, lng: 113.2644 },
    featured: false,
    statusLabel: "Active",
    metricLine: "Live2D · Spine · Mesh GPU",
    ctaLabel: "VIEW REPO",
    url: "",
    repo: "https://github.com/dengyie/open-pet",
    tags: ["Electron", "React", "Sidecar", "Plugin API"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 4,
    architectureHighlights: [
      "Electron 桌面渲染壳层 + 独立后端 Sidecar + React 可视化控制中心三层解耦架构",
      "支持多角色包热切换、动作响应状态机、多模态 AI 语音对话与本地插件生态",
      "内置面向本地智能体的桌面伴侣交互 API，核心与 UI 双层自动化测试覆盖",
    ],
    connections: ["mango-hub", "agent-fleet"],
  },
  {
    id: "cf-doh",
    index: "07",
    name: "Private DoH / DoT",
    englishName: "cf-doh",
    shortTag: "Private DoH · HK",
    subtitle: "自建 RFC 8484 DNS-over-HTTPS 与 DNS-over-TLS 边缘解析器",
    description:
      "基于 Cloudflare Workers 与共享无依赖解析核心构建，支持内外网分流、ECS 注入与并发上游容错竞速。",
    category: "Infra",
    region: "Taipei / Edge",
    regionGroup: "East Asia",
    regionHub: "hong-kong",
    // TODO: 核对地区 — Workers 跑在全球边缘网络，暂标亚太节点
    coordinates: { lat: 25.033, lng: 121.5654 },
    featured: false,
    statusLabel: "Active",
    metricLine: "10 STARS · RFC 8484 & 7858 · DNSSEC",
    ctaLabel: "INSPECT",
    url: "https://doh-demo.mangoqwq.com",
    repo: "https://github.com/dengyie/cf-doh",
    tags: ["CF Workers", "RFC 8484", "DNSSEC", "ECS"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 10,
    architectureHighlights: [
      "同构运行于 Cloudflare Workers 与 Node.js 18+ 的高性能 DoH（RFC 8484）与 DoT（RFC 7858）网关",
      "支持 EDNS Client Subnet（ECS）智能分流与 DNSSEC AD 位透传防污染校验",
      "零外部运行时依赖的二进制 DNS 报文编解码核心与并发上游容错竞速",
    ],
    connections: ["mango-hub", "tether-pool", "2fa-hub"],
  },
  {
    id: "2fa-hub",
    index: "08",
    name: "2FAHub 密钥中枢",
    englishName: "2FAHub",
    shortTag: "2FAHub · SG",
    subtitle: "零外部依赖 TOTP/HOTP 密钥库与 Agent 机器出码 API",
    description:
      "支持浏览器纯本地游客保险库与云端加密同步双模式，面向自动化工作流提供分权只读出码 API。",
    category: "Tools",
    region: "Singapore",
    regionGroup: "Southeast & South Asia",
    regionHub: "singapore",
    coordinates: { lat: 1.3521, lng: 103.8198 },
    featured: false,
    statusLabel: "Online",
    metricLine: "Zero-Dep · Node 24 · Machine API",
    ctaLabel: "LAUNCH",
    url: "https://2fa.mangoqwq.com",
    repo: "https://github.com/dengyie/2fa-hub",
    tags: ["Node 24", "Vue 3", "SQLite", "TOTP"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "零外部加密依赖的纯标准库 TOTP / HOTP 核心计算引擎",
      "支持浏览器纯本地游客保险库与自托管云端加密同步双模式无缝切换",
      "面向自动化 Agent 提供作用域受限的只读机器出码 API",
    ],
    connections: ["mango-hub", "one-mail", "slidex"],
  },
  {
    id: "awesome-ui",
    index: "09",
    name: "AwesomeUI 组件体系",
    englishName: "AwesomeUI",
    shortTag: "AwesomeUI · US-W",
    subtitle: "覆盖 284+ 单文件组件的跨框架 AI 原生视觉设计体系",
    description:
      "涵盖推理过程展示、工具调用监控、液体玻璃材质、WebGL 流体粒子、图表与无障碍抽屉，支持 React / Vue 3 / Vanilla。",
    category: "Web",
    region: "Oregon / US-West",
    regionGroup: "North America",
    regionHub: "us-west",
    coordinates: { lat: 45.5152, lng: -122.6784 },
    featured: false,
    statusLabel: "Online",
    metricLine: "284 Components · 3 Frameworks",
    ctaLabel: "BROWSE KIT",
    url: "https://awesome-ui.mangoqwq.com",
    repo: "https://github.com/dengyie/awesome-ui",
    tags: ["React", "Vue 3", "Web Components", "Zero-Dep"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "专为 LLM 代码生成打造的 284+ 单文件即拷即用前端原子组件体系，零黑盒依赖",
      "同一视觉规范同步覆盖 React (TSX)、Vue 3 (SFC) 与原生 Vanilla Web Component",
      "涵盖 AI 推理链可视化、工具调用遥测、WebGL 粒子流体与无障碍对话框原语",
    ],
    connections: ["mango-hub", "little-lighthouse", "trader-hub"],
  },
  {
    id: "one-image",
    index: "10",
    name: "OneImage 图像工作台",
    englishName: "OneImage Studio",
    shortTag: "OneImage · NJ",
    subtitle: "端侧 MI-GAN 智能擦除与高保真水印消除空间工作台",
    description:
      "支持浏览器本地 WebGPU/ONNX 推理的轻量图像处理工作站，集成非破坏性会话历史树、多图切换翻页与精准笔画修补。",
    category: "Tools",
    region: "Nanjing / Edge",
    regionGroup: "East Asia",
    regionHub: "shanghai",
    // TODO: 核对地区 — 纯静态 SPA 边缘托管，暂标华东节点
    coordinates: { lat: 32.0603, lng: 118.7969 },
    featured: false,
    statusLabel: "Online",
    metricLine: "Local-First · WebGPU · C2PA",
    ctaLabel: "OPEN STUDIO",
    url: "https://image.mangoqwq.com",
    repo: "https://github.com/dengyie/one-image",
    tags: ["React 19", "WebGPU", "C2PA", "MI-GAN"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "浏览器本地优先（Local-First）WebGPU / ONNX 智能图像擦除与高保真修复工作台",
      "内置 C2PA 数字内容凭证与元数据溯源校验引擎（Provenance Verification）",
      "非破坏性画布历史树、多图快速翻页对比与像素级笔画蒙版精修",
    ],
    connections: ["mango-api", "one-video"],
  },
  {
    id: "one-video",
    index: "11",
    name: "OneVideo 视频流水线",
    englishName: "OneVideo Engine",
    shortTag: "OneVideo · SG",
    subtitle: "面向 AI 智能体的 11 级有限状态机旁白与动效渲染流水线",
    description:
      "基于 Remotion 4 与 FFmpeg 打造的可编程视频合成系统，具备 2.5D 深度定焦、重拍节拍吸附、TTS 合成与响度 QC 门控。",
    category: "AI & API",
    region: "Singapore",
    regionGroup: "Southeast & South Asia",
    regionHub: "singapore",
    // TODO: 核对地区 — 新加坡渲染节点，坐标略作经纬错开以免与 2FAHub 重叠
    coordinates: { lat: 3.1, lng: 105.2 },
    featured: false,
    statusLabel: "Open Source",
    metricLine: "Remotion 4 · 11-Stage FSM",
    ctaLabel: "VIEW REPO",
    url: "",
    repo: "https://github.com/dengyie/one-video",
    tags: ["Remotion v4", "TypeScript", "FFmpeg 6", "TTS"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 3,
    architectureHighlights: [
      "面向数据叙事与纪录片的 11 级门控有限状态机（Gated FSM）可编程视频生产管线",
      "基于 Remotion v4 与 FFmpeg 6+ 的动效镜头编排、2.5D 景深运镜与节拍吸附",
      "集成自动化旁白 TTS 合成与音频响度质量门禁（Loudness QC Gate）",
    ],
    connections: ["mango-api", "one-image"],
  },
  {
    id: "decidex",
    index: "12",
    name: "DecideX 决策基座",
    englishName: "DecideX Runtime",
    shortTag: "DecideX · SH",
    subtitle: "面向 System One 超低延迟推理的形式化博弈决策运行时",
    description:
      "五阶段确定性决策演算管道（证据装配、模型研判、安全门控、保底回退与遥测记忆），包含 Balatro WASM 移植版与 CDP 引擎。",
    category: "AI & API",
    region: "Shanghai / East",
    regionGroup: "East Asia",
    regionHub: "shanghai",
    // TODO: 核对地区 — 华东云节点承载 WASM Demo，坐标微调防与 AgentFleet 重叠
    coordinates: { lat: 29.8, lng: 122.4 },
    featured: false,
    statusLabel: "Demo Live",
    metricLine: "552 Tests · <100ms · 5-Stage",
    ctaLabel: "PLAY DEMO",
    url: "https://balatro.mangoqwq.com",
    repo: "https://github.com/dengyie/decidex",
    tags: ["Python", "Pydantic v2", "FastAPI", "WASM"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 2,
    architectureHighlights: [
      "面向 System One 快思考博弈模型的工业级确定性安全推理基座（552 项单测通过）",
      "五阶段演算管道：证据装配、模型研判、安全门控、确定性保底回退与遥测记忆",
      "配套在线 Balatro WASM 实时策略博弈演示环境与 CDP 桥接器",
    ],
    connections: ["agent-fleet", "mango-api"],
  },
  {
    id: "trader-hub",
    index: "13",
    name: "Trader Hub 量化中枢",
    englishName: "Trader Hub",
    shortTag: "Trader · US",
    subtitle: "五市场跨资产行情可视化、纸面撮合与 MCP 智能体分析中枢",
    description:
      "整合 US / HK / JP / CN 与 Crypto 实时行情的轻量研究工作台，支持多币种虚拟撮合引擎与 AI 策略触发器。",
    category: "Tools",
    region: "Chicago / US-Central",
    regionGroup: "North America",
    regionHub: "us-west",
    coordinates: { lat: 41.8781, lng: -87.6298 },
    featured: false,
    statusLabel: "Online",
    metricLine: "TradingView · WebSocket · Paper Ledger",
    ctaLabel: "OPEN HUB",
    url: "https://trader.mangoqwq.com",
    repo: "https://github.com/dengyie/schwab-trader",
    tags: ["FastAPI", "TradingView", "WebSocket", "LLM Tools"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "基于 TradingView Lightweight Charts 的毫秒级实时 K 线看板与持仓成本动态标注",
      "Python FastAPI 异步网关 + 全双工 WebSocket 行情流与本地零风险虚拟撮合账本",
      "支持市价 / 限价 / 止损单策略验证，原生输出 DataFrame 特征与 Agent Tool-Calling 上下文",
    ],
    connections: ["mango-hub", "awesome-ui"],
  },
  {
    id: "mango-share",
    index: "14",
    name: "MangoShare 资源枢纽",
    englishName: "MangoShare Hub",
    shortTag: "Share · EU",
    subtitle: "开发者出海福利、基础设施索引与数字工具聚合门户",
    description:
      "采用流式分批渲染与轻量组件库重构的知识导航门户，汇集支付工具、开源镜像与开发者公益节点索引。",
    category: "Web",
    region: "Amsterdam / EU",
    regionGroup: "Europe",
    regionHub: "frankfurt",
    // TODO: 核对地区 — 原欧洲节点并经 Cloudflare 加速，暂保留阿姆斯特丹落点
    coordinates: { lat: 52.3676, lng: 4.9041 },
    featured: false,
    statusLabel: "Online",
    metricLine: "React · Virtual Stream · CF",
    ctaLabel: "VISIT SITE",
    url: "https://share.mangoqwq.com",
    repo: "https://github.com/dengyie/mango-share",
    tags: ["TypeScript", "Paper-Ink UI", "CF Edge", "eSIM"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "瑞士纸墨排印风格的出海数字资源、全球 eSIM 测速选型与跨境金融工具索引站",
      "采用流式分批渲染与边缘静态分发，支持多维标签即时筛选",
    ],
    connections: ["one-mail", "little-lighthouse", "pan-router"],
  },
  {
    id: "pan-router",
    index: "15",
    name: "PanRouter 直链聚合",
    englishName: "PanRouter",
    shortTag: "PanRouter · FR",
    subtitle: "轻量 Go 网盘分享直链解析路由与配套桌面同步客户端",
    description:
      "按协议约束在 302、aria2 与流式代理中转间智能择路，确保文件名与元数据完整还原。",
    category: "Tools",
    region: "Roubaix / EU",
    regionGroup: "Europe",
    regionHub: "frankfurt",
    // TODO: 核对地区 — 欧洲容灾节点代表落点
    coordinates: { lat: 50.6927, lng: 3.1778 },
    featured: false,
    statusLabel: "Online",
    metricLine: "Go Backend · Kotlin Desktop · Aria2",
    ctaLabel: "OPEN",
    url: "https://pan.mangoqwq.com",
    repo: "https://github.com/dengyie/pan-router",
    tags: ["Go", "Kotlin Desktop", "SQLite WAL", "Aria2"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 1,
    architectureHighlights: [
      "自托管网盘分享直链解析路由服务与配套 Windows 桌面客户端 MangoRouter（Kotlin）",
      "按上游协议约束在 302 直连、Aria2 RPC 投递与流式代理中转间智能择路并完整还原元数据",
    ],
    connections: ["mango-share", "one-mail"],
  },
  {
    id: "phone-playwright",
    index: "16",
    name: "PhonePlaywright",
    englishName: "PhonePlaywright",
    shortTag: "PhonePW · APAC",
    subtitle: "Playwright 风格的移动端 ADB + CDP 自动化执行与录制引擎",
    description:
      "将可交互性状态机、混合 WebView CDP 穿透、贝塞尔手势与 Set-of-Mark 视觉锚定引入移动端 UI 自动化工程。",
    category: "Tools",
    region: "Pune / APAC",
    regionGroup: "Southeast & South Asia",
    regionHub: "singapore",
    // TODO: 核对地区 — 开源驱动关联亚太云测试节点
    coordinates: { lat: 18.5204, lng: 73.8567 },
    featured: false,
    statusLabel: "Open Source",
    metricLine: "ADB · CDP · Set-of-Mark",
    ctaLabel: "VIEW SKILL",
    url: "",
    repo: "https://github.com/dengyie/awesome-skills",
    tags: ["Python", "ADB", "CDP", "Set-of-Mark"],
    pinColor: "cobalt",
    health: "healthy",
    architectureHighlights: [
      "将 Playwright 可交互性等待状态机、混合 WebView CDP 穿透与拟人贝塞尔手势引入 Android ADB",
      "支持 Set-of-Mark 视觉锚点标注与操作轨迹录制回放，服务于多端 Agent 自动化测试",
    ],
    connections: ["awesome-skills", "slidex", "agent-fleet"],
  },
  {
    id: "zcode-hub",
    index: "17",
    name: "ZCodeHub 双协议网关",
    englishName: "ZCodeHub (zcode2api)",
    shortTag: "ZCodeHub · US-W",
    subtitle: "169 STARS · 高可用 Anthropic & OpenAI 双协议网关与账号指纹池编排引擎",
    description:
      "面向多上游编程模型的高弹性双协议反向代理与舰队运营引擎，内置独立指纹隔离池、动态健康度熔断、配额预检与流式工具调用转译。",
    category: "AI & API",
    region: "Seattle / US-West",
    regionGroup: "North America",
    regionHub: "us-west",
    coordinates: { lat: 47.6062, lng: -122.3321 },
    featured: false,
    statusLabel: "169 STARS · OSS",
    metricLine: "169 STARS · 813 Tests · Dual-Protocol",
    ctaLabel: "VIEW REPO",
    url: "",
    repo: "https://github.com/dengyie/zcode2api",
    tags: ["Python 3.11+", "FastAPI", "Anthropic/OpenAI", "813 Tests"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 169,
    architectureHighlights: [
      "GitHub 169 Stars 高可用双协议网关，原生暴露 Anthropic Messages 与 OpenAI Chat/Responses 接口",
      "每账号独立设备指纹池与动态会话轮转编排，隔离单账号限流与上游抖动",
      "813 项自动化回归测试全量覆盖流式 SSE 转译、工具调用与故障恢复",
    ],
    connections: ["mango-api", "cnb2api", "agent-fleet"],
  },
  {
    id: "cnb2api",
    index: "18",
    name: "CNB2API 云端桥接",
    englishName: "CNB2API Gateway",
    shortTag: "CNB2API · SZ",
    subtitle: "108 STARS · 云端工作区模型无损转译 OpenAI & Anthropic Claude 双协议网关",
    description:
      "基于 Node.js 22+ 构建的轻量生产级双协议桥接器，将云端工作区模型会话无损映射为标准 OpenAI 与 Claude Code 兼容端点。",
    category: "AI & API",
    region: "Shenzhen / South China",
    regionGroup: "East Asia",
    regionHub: "hong-kong",
    coordinates: { lat: 22.5431, lng: 114.0579 },
    featured: false,
    statusLabel: "108 STARS · OSS",
    metricLine: "108 STARS · 103 Tests · Node 22+",
    ctaLabel: "VIEW REPO",
    url: "",
    repo: "https://github.com/dengyie/cnb2api",
    tags: ["Node.js 22+", "OpenAI", "Anthropic Claude", "103 Tests"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 108,
    architectureHighlights: [
      "GitHub 108 Stars 开源双协议桥接网关，零侵入兼容 Claude Code、Cursor 与各类 OpenAI 客户端",
      "支持流式思维链（Thinking）块映射、多轮上下文归一化与自动连接池保活",
      "103 项契约与流式解析单测保障协议边缘情况稳定性",
    ],
    connections: ["mango-api", "zcode-hub", "awesome-skills"],
  },
  {
    id: "awesome-skills",
    index: "19",
    name: "Awesome Skills 技能生态",
    englishName: "Awesome Skills",
    shortTag: "Skills · OSA",
    subtitle: "81 STARS · 遵循 Open Agent Skills 规范的生产级工程智能体技能集合",
    description:
      "面向 Claude Code、Codex、ZCode 与 Cursor 的标准化智能体技能仓库，涵盖深度代码审查、网络隧道编排、多端 UI 自动化与系统排障工作流。",
    category: "AI & API",
    region: "Osaka / Kansai",
    regionGroup: "East Asia",
    regionHub: "tokyo",
    coordinates: { lat: 34.6937, lng: 135.5023 },
    featured: false,
    statusLabel: "81 STARS · OSS",
    metricLine: "81 STARS · Agent Skills Spec · Multi-Runtime",
    ctaLabel: "EXPLORE SKILLS",
    url: "",
    repo: "https://github.com/dengyie/awesome-skills",
    tags: ["Agent Skills", "Claude Code", "Codex", "Python"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 81,
    architectureHighlights: [
      "GitHub 81 Stars 标准化 Agent Skills 生态，严格遵循 Open Agent Skills 渐进式加载规范",
      "同一套技能定义跨 Claude Code、Codex CLI、ZCode 与 Cursor 即插即用",
      "沉淀自动化代码审计、安全内网穿透、移动端 ADB+CDP 驱动等高复用工程剧本",
    ],
    connections: ["agent-fleet", "phone-playwright", "little-lighthouse"],
  },
  {
    id: "tetherly",
    index: "20",
    name: "Tetherly 跨端互联引擎",
    englishName: "Tetherly Runtime",
    shortTag: "Tetherly · ZRH",
    subtitle: "Rust 8-Crate 模块化跨终端设备互联、外设共享与端到端加密运行时",
    description:
      "基于 Rust 1.82+ 构建的轻量级点对点个人设备互联基座，集成 SPAKE2 口令认证与 Noise IK 加密传输，实现跨平台剪贴板、外设与本地资源安全协同。",
    category: "Infra",
    region: "Zurich / Central EU",
    regionGroup: "Europe",
    regionHub: "frankfurt",
    coordinates: { lat: 47.3769, lng: 8.5417 },
    featured: false,
    statusLabel: "Rust · 800+ Tests",
    metricLine: "Rust 1.82+ · 8 Crates · SPAKE2/Noise IK",
    ctaLabel: "VIEW REPO",
    url: "",
    repo: "https://github.com/dengyie/tetherly",
    tags: ["Rust", "SPAKE2", "Noise IK", "P2P Mesh"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 4,
    architectureHighlights: [
      "纯 Rust 1.82+ 编写的 8-Crate 解耦架构（协议、密码学、发现、传输与外设绑定分离）",
      "采用 SPAKE2 零知识口令配对与 Noise IK 握手协议实现硬件级端到端加密",
      "超过 800 项跨模块单元测试与属性测试覆盖网络抖动与重连状态机",
    ],
    connections: ["mango-hub", "tether-pool"],
  },
  {
    id: "slidex",
    index: "21",
    name: "SlideX & AutomationKit",
    englishName: "SlideX & AutomationKit",
    shortTag: "SlideX · KUL",
    subtitle: "PyPI 确定性跨端自动化基座与 OpenCV 视觉轨迹挑战求解引擎",
    description:
      "将已发布至 PyPI 的确定性自动化运行时（dengyie-automation-kit）与计算机视觉验证码识别及拟人动力学轨迹引擎 SlideX 深度融合。",
    category: "Tools",
    region: "Kuala Lumpur / SEA",
    regionGroup: "Southeast & South Asia",
    regionHub: "singapore",
    coordinates: { lat: 3.139, lng: 101.6869 },
    featured: false,
    statusLabel: "21 STARS · PyPI Live",
    metricLine: "21 STARS · PyPI Package · 932+ Tests",
    ctaLabel: "PYPI PACKAGE",
    url: "https://pypi.org/project/dengyie-automation-kit/",
    repo: "https://github.com/dengyie/slidex",
    tags: ["PyPI", "Playwright", "OpenCV", "UIAutomator2"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 21,
    architectureHighlights: [
      "核心基座已正式发布至 PyPI（dengyie-automation-kit），解耦任务生命周期与 Selenium / Playwright / UIAutomator2 驱动",
      "SlideX 结合 OpenCV 边缘特征匹配、服务商指纹识别与拟人加减速轨迹仿真",
      "AutomationKit 核心仓库通过 932 项确定性单元测试与契约回归验证",
    ],
    connections: ["phone-playwright", "2fa-hub", "awesome-skills"],
  },
  {
    id: "tether-pool",
    index: "22",
    name: "TetherPool 网格出口池",
    englishName: "TetherPool & Connect",
    shortTag: "TetherPool · SEL",
    subtitle: "横跨 EasyTier P2P 网格的双栈出口代理池与零依赖订阅分发中枢",
    description:
      "在同一契约单仓内协同两大独立容灾服务：基于 EasyTier 虚拟对等网的双栈出口网关池 TetherPool，以及纯 Python 标准库零依赖、带防泄漏门控的订阅站 MangoConnect。",
    category: "Infra",
    region: "Seoul / Northeast Asia",
    regionGroup: "East Asia",
    regionHub: "tokyo",
    coordinates: { lat: 37.5665, lng: 126.978 },
    featured: false,
    statusLabel: "Mesh Active",
    metricLine: "EasyTier P2P · Dual-Stack · Leak-Gated",
    ctaLabel: "VIEW REPO",
    url: "",
    repo: "https://github.com/dengyie/tether-pool",
    tags: ["EasyTier", "Python Stdlib", "Dual-Stack", "Sing-Box"],
    pinColor: "cobalt",
    health: "healthy",
    stars: 1,
    architectureHighlights: [
      "基于 EasyTier P2P 网格聚合跨地域双栈出口节点，提供统一健康探测与故障自动摘除",
      "内嵌纯 Python 标准库 SSR 订阅共享站 mango-connect，支持独立可吊销令牌与 Clash / sing-box / Surge 多格式输出",
      "发布流水线内置严格敏感信息防泄漏门控（Leak-Gated Release）与契约版本化校验",
    ],
    connections: ["mango-hub", "tetherly", "cf-doh"],
  },
];

export const CORE_SERVICE_IDS = [
  "mango-api",
  "one-mail",
  "little-lighthouse",
  "agent-fleet",
  "open-pet",
] as const;

export const CORE_SERVICES: ProjectItem[] = CORE_SERVICE_IDS.map((id) =>
  PROJECTS.find((p) => p.id === id)
).filter((p): p is ProjectItem => Boolean(p));

export const FEATURED_PROJECTS: ProjectItem[] = PROJECTS.filter((p) => p.featured);
export const EXTENDED_PROJECTS: ProjectItem[] = PROJECTS.filter((p) => !p.featured);

export function getProjectById(id: string | null | undefined): ProjectItem | undefined {
  if (!id) return undefined;
  return PROJECTS.find((p) => p.id === id);
}

export function getRegionHub(id: RegionHubId): RegionHub {
  return REGION_HUBS.find((h) => h.id === id) ?? REGION_HUBS[1];
}

export function getHubProjects(hubId: RegionHubId): ProjectItem[] {
  return PROJECTS.filter((p) => p.regionHub === hubId);
}

export function getProjectHub(project: ProjectItem): RegionHub {
  return getRegionHub(project.regionHub);
}

export function formatLatLng(coords: GeoCoordinates): string {
  const latDir = coords.lat >= 0 ? "N" : "S";
  const lngDir = coords.lng >= 0 ? "E" : "W";
  return `${Math.abs(coords.lat).toFixed(4)}° ${latDir}  ${Math.abs(coords.lng).toFixed(4)}° ${lngDir}`;
}
