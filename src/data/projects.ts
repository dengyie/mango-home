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
    repo: "",
    tags: ["Go", "LoadBalancer", "OpenAI/Claude", "Cloudflare"],
    pinColor: "cobalt",
    health: "healthy",
    connections: ["agent-fleet", "one-image", "one-video", "mango-hub"],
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
    tags: ["CF Workers", "D1", "Vue 3", "Passkey"],
    pinColor: "cobalt",
    health: "healthy",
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
    tags: ["Go", "Mesh", "Komari", "Telemetry"],
    pinColor: "cobalt",
    health: "healthy",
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
    metricLine: "#AI  #Systems  #Infra",
    ctaLabel: "READ ESSAY",
    url: "https://share.mangoqwq.com/blog/",
    repo: "https://github.com/dengyie/dengyie.github.io",
    tags: ["Markdown", "AI Agent", "Architecture", "RSS"],
    pinColor: "cobalt",
    health: "healthy",
    connections: ["mango-share", "awesome-ui"],
  },
  {
    id: "agent-fleet",
    index: "05",
    name: "AgentFleet",
    englishName: "AgentFleet",
    shortTag: "Agent-Fleet · SH",
    subtitle: "零信任多智能体遥测控制面与 Native Session 持久工作区",
    description:
      "统一调度多引擎编程智能体（Claude Code、Codex CLI、Hermes 等），支持端到端签名守护进程、SSE 实时观测流与可恢复检查点。",
    category: "AI & API",
    region: "Shanghai",
    regionGroup: "East Asia",
    regionHub: "shanghai",
    coordinates: { lat: 31.2304, lng: 121.4737 },
    featured: false,
    statusLabel: "Running",
    metricLine: "Push-Only · 5 Agent Engines",
    ctaLabel: "OPEN HUB",
    url: "https://agent.mangoqwq.com",
    repo: "https://github.com/dengyie/agent-fleet",
    tags: ["Go", "Multi-Agent", "SSE", "SQLite"],
    pinColor: "cobalt",
    health: "healthy",
    connections: ["mango-api", "mango-hub", "one-mail"],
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
    ctaLabel: "DETAILS",
    url: "",
    repo: "",
    tags: ["Electron", "Live2D", "Node", "React"],
    pinColor: "cobalt",
    health: "healthy",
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
    metricLine: "RFC 8484 · DoT · KV Rules",
    ctaLabel: "INSPECT",
    url: "https://doh-demo.mangoqwq.com",
    repo: "",
    tags: ["CF Workers", "DNSSEC", "DoT", "ESM"],
    pinColor: "cobalt",
    health: "healthy",
    connections: ["mango-hub", "2fa-hub"],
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
    connections: ["mango-hub", "one-mail", "one-video"],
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
    tags: ["React", "Vue 3", "WebGL", "Design Kit"],
    pinColor: "cobalt",
    health: "healthy",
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
    metricLine: "Local-First · WebGPU · MI-GAN",
    ctaLabel: "OPEN STUDIO",
    url: "https://image.mangoqwq.com",
    repo: "",
    tags: ["WebGPU", "MI-GAN", "Canvas", "React"],
    pinColor: "cobalt",
    health: "healthy",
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
    repo: "https://github.com/dengyie/OneVideo",
    tags: ["Remotion 4", "Node.js", "FFmpeg", "TTS"],
    pinColor: "cobalt",
    health: "healthy",
    connections: ["mango-api", "2fa-hub"],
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
    metricLine: "<100ms · 5-Stage Pipeline",
    ctaLabel: "PLAY DEMO",
    url: "https://balatro.mangoqwq.com",
    repo: "https://github.com/dengyie/decidex",
    tags: ["Python", "WASM", "System One", "CDP"],
    pinColor: "cobalt",
    health: "healthy",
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
    metricLine: "5 Markets · MCP · FastAPI",
    ctaLabel: "OPEN HUB",
    url: "https://trader.mangoqwq.com",
    repo: "",
    tags: ["FastAPI", "React", "TradingView", "MCP"],
    pinColor: "cobalt",
    health: "healthy",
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
    repo: "",
    tags: ["React", "Tailwind", "CF Edge", "Curation"],
    pinColor: "cobalt",
    health: "healthy",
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
    metricLine: "Go 1.26 · SQLite WAL · Desktop",
    ctaLabel: "OPEN",
    url: "https://pan.mangoqwq.com",
    repo: "https://github.com/dengyie/pan-router",
    tags: ["Go", "Chi", "SQLite WAL", "Tunnel"],
    pinColor: "cobalt",
    health: "healthy",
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
    tags: ["Python", "ADB", "CDP", "MCP"],
    pinColor: "cobalt",
    health: "healthy",
    connections: ["agent-fleet", "2fa-hub"],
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
