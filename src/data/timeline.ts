import type { RoadmapNode } from "../components/awesome-ui/RoadmapTimeline";
import type { LogoItem } from "../components/awesome-ui/LogoCloud";

export interface JourneyStageDetail {
  id: string;
  period: string;
  role: string;
  focus: string[];
  outcomes: string[];
}

export const JOURNEY_NODES: RoadmapNode[] = [
  {
    id: "research",
    index: "01",
    title: "航天系统与安全图谱研究",
    subtitle: "系统工程基础、Transformer / ERNIE 篇章抽取与知识图谱建模",
    stageColor: "var(--stage-1)",
    status: "completed",
    tags: ["NLP & KG"],
  },
  {
    id: "client",
    index: "02",
    title: "亿级海外移动客户端核心架构",
    subtitle: "高并发账号与安全存储体系、多端认证与端内包体积极致治理",
    stageColor: "var(--stage-2)",
    status: "completed",
    tags: ["Android"],
  },
  {
    id: "studio",
    index: "03",
    title: "独立全栈与 AI Agent 架构工作室",
    subtitle: "零信任多 Agent 控制面、多模态状态机流水线与高可用协议网关",
    stageColor: "var(--stage-3)",
    status: "active",
    tags: ["AI & Infra"],
  },
  {
    id: "ecosystem",
    index: "04",
    title: "Mango 开源与自托管数字生态",
    subtitle: "50+ 公开工程仓库、284x3 端 UI 组件库与全域自动化站群",
    stageColor: "var(--stage-4)",
    status: "active",
    tags: ["Open Source"],
  },
];

export const JOURNEY_DETAILS: Record<string, JourneyStageDetail> = {
  research: {
    id: "research",
    period: "2017 – 2022",
    role: "系统工程研究 / 计算机应用技术硕士",
    focus: [
      "面向 Web 安全漏洞与事件抽取的 BERT / ERNIE 篇章级序列化模型",
      "复杂系统边界建模、跨模块数据清洗与 Neo4j 安全知识图谱构建",
      "于 MLNLP 国际学术会议发表第一作者论文并完成全流程工程验证",
    ],
    outcomes: ["系统工程方法论", "Transformer / NLP", "Neo4j 知识图谱"],
  },
  client: {
    id: "client",
    period: "2022 – 2025",
    role: "海外电商客户端核心开发工程师",
    focus: [
      "主导账号登录、三方认证与安全风控核心业务架构，服务亿级海外活跃设备",
      "构建内存 / 文件 / MMKV 三层容灾存储与动态信封加密传输链路",
      "深度内联与裁剪重构多套海外三方登录 SDK，端内包体积累计缩减 1MB+",
    ],
    outcomes: ["Kotlin / Android", "ViewModel / MVI", "端侧安全加密"],
  },
  studio: {
    id: "studio",
    period: "2025 – 至今",
    role: "独立开发者 / 全栈与 AI Agent 架构研发",
    focus: [
      "设计 Push-Only 零信任多智能体编排控制面 AgentFleet 与 Lease 租约调度",
      "构建 11 级有限状态机驱动的 OneVideo 多模态视频渲染与广播级 QC 流水线",
      "打造支持单模型粒度熔断与流式无损转译的 MangoApi / 2API 网关集群",
    ],
    outcomes: ["AgentFleet", "OneVideo", "MangoApi / DecideX"],
  },
  ecosystem: {
    id: "ecosystem",
    period: "持续演进",
    role: "Mango Ecosystem · @dengyie",
    focus: [
      "维护覆盖 React / Vue 3 / Vanilla 三端 852 个源文件的开源组件库 AwesomeUI",
      "建设 One 生产力套件、零知识密码库 LockKey / 2FAHub 与局域网互联 Tetherly",
      "基于 Mesh 组网、Cloudflare Tunnel 与自动化工作流运营全栈自托管数字枢纽",
    ],
    outcomes: ["AwesomeUI v3.19", "One & Mango 套件", "自托管基础设施"],
  },
};

export const TECH_STACK_LOGOS: LogoItem[] = [
  { name: "TypeScript" },
  { name: "Python" },
  { name: "Go" },
  { name: "Kotlin" },
  { name: "React 19" },
  { name: "Vue 3" },
  { name: "FastAPI" },
  { name: "Tailwind v4" },
  { name: "Playwright" },
  { name: "Cloudflare" },
  { name: "Docker" },
  { name: "PyTorch" },
];
