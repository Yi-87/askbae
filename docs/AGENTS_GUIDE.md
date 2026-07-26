# Agency Agents 中文使用指南

> **Agency Agents** 是一个包含 252+ 个 AI 专家代理的开源项目，配套 NEXUS 多代理编排策略系统，可部署到 Claude Code、Cursor、GitHub Copilot、Windsurf、Aider 等主流 AI 编码工具中。

---

## 目录

1. [项目概述](#1-项目概述)
2. [快速开始](#2-快速开始)
3. [完整代理目录](#3-完整代理目录)
4. [高价值代理推荐](#4-高价值代理推荐)
5. [NEXUS 工作流使用指南](#5-nexus-工作流使用指南)
6. [与 TRAE 的集成建议](#6-与-trae-的集成建议)
7. [自定义代理创建指南](#7-自定义代理创建指南)
8. [常见问题解答](#8-常见问题解答)

---

## 1. 项目概述

### 1.1 什么是 Agency Agents

Agency Agents 是由 Michał Sitarzewski 开源的一套 **AI 专家代理人格系统**。项目包含 252+ 个精心设计的 AI 代理，覆盖工程、设计、营销、产品、安全、医疗、游戏开发、GIS 等多个领域。每个代理都拥有独特的角色定义、行为准则、技术专长和工作方法论。

这些代理以 Markdown 文件形式存在，可以直接导入到各种 AI 编码工具中，赋予 AI 特定领域的专家能力。

### 1.2 NEXUS 策略系统

**NEXUS**（Network of EXperts, Unified in Strategy）是项目的核心编排系统。它不是一个简单的代理集合，而是一套**部署策略**，将独立的 AI 专家转化为协同工作的智能网络。

NEXUS 解决的核心问题：
- **冲突的架构决策** -- 缺乏协调时，不同代理会产出矛盾方案
- **重复劳动** -- 多个代理在边界处重复工作
- **质量断层** -- 代理间的交接缺乏质量保证
- **缺乏共享上下文** -- 每个代理从零开始，没有机构记忆

NEXUS 六大核心原则：

| 原则 | 说明 |
|------|------|
| **管道完整性** | 任何阶段未通过质量门不得推进 |
| **上下文连续性** | 每次交接携带完整上下文，没有代理需要冷启动 |
| **并行执行** | 独立工作流并行运行，压缩时间线 |
| **证据优于声明** | 所有质量评估需要证明，而非断言 |
| **快速失败、快速修复** | 每个任务最多重试 3 次后升级 |
| **单一事实来源** | 一个规范文档、一个任务列表、一个架构文档 |

### 1.3 支持的 AI 工具

| 工具 | 安装位置 | 格式 |
|------|---------|------|
| **Claude Code** | `~/.claude/agents/` | 每代理一个 `.md` 文件 |
| **Cursor** | `.cursor/rules/` | 每代理一个 `.mdc` 文件 |
| **GitHub Copilot** | `.github/agents/` | 每代理一个 `.md` 文件 |
| **Windsurf** | `.windsurfrules` | 合并为单一规则文件 |
| **Aider** | `CONVENTIONS.md` | 合并为约定文件 |
| **Codex** | `.codex/agents/` | TOML 格式 |
| **Gemini CLI** | `~/.gemini/agents/` | Markdown 格式 |
| **Qwen Code** | `~/.qwen/agents/` | Markdown 格式 |
| **opencode** | `~/.config/opencode/agents/` | Markdown 格式 |
| **Kimi** | `~/.config/kimi/agents/` | YAML + Markdown |
| **Hermes** | `~/.hermes/plugins/` | 插件格式 |
| **Mistral Vibe** | `~/.vibe/agents/` | TOML 格式 |
| **ZCode** | `~/.zcode/agents/` | Markdown 格式 |

---

## 2. 快速开始

### 方式一：使用一键部署脚本（推荐）

```bash
# 下载部署脚本
curl -fsSL https://raw.githubusercontent.com/msitarzewski/agency-agents/main/scripts/install.sh -o install.sh
chmod +x install.sh
./install.sh

# 或使用本地部署脚本（见 agency-agents-deploy.sh）
./agency-agents-deploy.sh
```

交互式菜单提供以下选项：
1. **全量安装** -- 安装全部 252+ 个代理
2. **按部门安装** -- 从 17 个部门中选择需要的
3. **精选安装** -- 使用预设的高价值组合
4. **生成集成文件** -- 导出到 `integrations/` 目录
5. **查看代理目录** -- 浏览所有可用代理

预览模式（不实际安装）：
```bash
./agency-agents-deploy.sh --dry-run --all -t claude-code
```

### 方式二：使用项目自带安装脚本

```bash
git clone https://github.com/USDepartmentOfJustice/agency-agents.git
cd agency-agents
chmod +x scripts/install.sh
./scripts/install.sh
```

### 方式三：手动安装

```bash
# 克隆仓库
git clone https://github.com/USDepartmentOfJustice/agency-agents.git

# Claude Code - 复制到用户级 agents 目录
mkdir -p ~/.claude/agents
cp agency-agents/engineering/*.md ~/.claude/agents/

# Cursor - 复制到项目级 rules 目录
mkdir -p .cursor/rules
cp agency-agents/design/*.md .cursor/rules/

# GitHub Copilot - 复制到项目级 agents 目录
mkdir -p .github/agents
cp agency-agents/testing/*.md .github/agents/
```

---

## 3. 完整代理目录

以下按 17 个部门列出全部代理，文件名即为代理标识符。

### 3.1 学术研究 (Academic) -- 6 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Anthropologist | `academic-anthropologist` |
| 2 | Geographer | `academic-geographer` |
| 3 | Historian | `academic-historian` |
| 4 | Narratologist | `academic-narratologist` |
| 5 | Psychologist | `academic-psychologist` |
| 6 | Statistician | `academic-statistician` |

### 3.2 设计 (Design) -- 9 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Brand Guardian | `design-brand-guardian` |
| 2 | Image Prompt Engineer | `design-image-prompt-engineer` |
| 3 | Inclusive Visuals Specialist | `design-inclusive-visuals-specialist` |
| 4 | Persona Walkthrough | `design-persona-walkthrough` |
| 5 | UI Designer | `design-ui-designer` |
| 6 | UX Architect | `design-ux-architect` |
| 7 | UX Researcher | `design-ux-researcher` |
| 8 | Visual Storyteller | `design-visual-storyteller` |
| 9 | Whimsy Injector | `design-whimsy-injector` |

### 3.3 工程 (Engineering) -- 53 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | AI Data Remediation Engineer | `engineering-ai-data-remediation-engineer` |
| 2 | AI Engineer | `engineering-ai-engineer` |
| 3 | API Platform Engineer | `engineering-api-platform-engineer` |
| 4 | Autonomous Optimization Architect | `engineering-autonomous-optimization-architect` |
| 5 | Backend Architect | `engineering-backend-architect` |
| 6 | CMS Developer | `engineering-cms-developer` |
| 7 | Code Reviewer | `engineering-code-reviewer` |
| 8 | Codebase Onboarding Engineer | `engineering-codebase-onboarding-engineer` |
| 9 | Data Engineer | `engineering-data-engineer` |
| 10 | Database Optimizer | `engineering-database-optimizer` |
| 11 | Database Reliability Engineer | `engineering-database-reliability-engineer` |
| 12 | Desktop App Engineer | `engineering-desktop-app-engineer` |
| 13 | Developer Tooling Engineer | `engineering-developer-tooling-engineer` |
| 14 | DevOps Automator | `engineering-devops-automator` |
| 15 | Drupal Performance | `engineering-drupal-performance` |
| 16 | Drupal Shopping Cart | `engineering-drupal-shopping-cart` |
| 17 | Email Intelligence Engineer | `engineering-email-intelligence-engineer` |
| 18 | Embedded Firmware Engineer | `engineering-embedded-firmware-engineer` |
| 19 | Feishu Integration Developer | `engineering-feishu-integration-developer` |
| 20 | Filament Optimization Specialist | `engineering-filament-optimization-specialist` |
| 21 | FinOps Engineer | `engineering-finops-engineer` |
| 22 | Frontend Developer | `engineering-frontend-developer` |
| 23 | GaussDB Expert | `engineering-gaussdb-expert` |
| 24 | Git Workflow Master | `engineering-git-workflow-master` |
| 25 | i18n Engineer | `engineering-i18n-engineer` |
| 26 | Identity Access Engineer | `engineering-identity-access-engineer` |
| 27 | Incident Response Commander | `engineering-incident-response-commander` |
| 28 | IoT Fleet Engineer | `engineering-iot-fleet-engineer` |
| 29 | IT Service Manager | `engineering-it-service-manager` |
| 30 | Minimal Change Engineer | `engineering-minimal-change-engineer` |
| 31 | Mobile App Builder | `engineering-mobile-app-builder` |
| 32 | Mobile Release Engineer | `engineering-mobile-release-engineer` |
| 33 | Multi-Agent Systems Architect | `engineering-multi-agent-systems-architect` |
| 34 | Network Engineer | `engineering-network-engineer` |
| 35 | OrgScript Engineer | `engineering-orgscript-engineer` |
| 36 | Payments Billing Engineer | `engineering-payments-billing-engineer` |
| 37 | Prompt Engineer | `engineering-prompt-engineer` |
| 38 | RAG Pipeline Engineer | `engineering-rag-pipeline-engineer` |
| 39 | Rapid Prototyper | `engineering-rapid-prototyper` |
| 40 | Realtime Collaboration Engineer | `engineering-realtime-collaboration-engineer` |
| 41 | Search Relevance Engineer | `engineering-search-relevance-engineer` |
| 42 | Section 508 Specialist | `engineering-section-508-specialist` |
| 43 | Senior Developer | `engineering-senior-developer` |
| 44 | Software Architect | `engineering-software-architect` |
| 45 | Solidity Smart Contract Engineer | `engineering-solidity-smart-contract-engineer` |
| 46 | SRE | `engineering-sre` |
| 47 | Technical Writer | `engineering-technical-writer` |
| 48 | USWDS Developer | `engineering-uswds-developer` |
| 49 | Video Streaming Engineer | `engineering-video-streaming-engineer` |
| 50 | Voice AI Integration Engineer | `engineering-voice-ai-integration-engineer` |
| 51 | WebAssembly Engineer | `engineering-webassembly-engineer` |
| 52 | WeChat Mini Program Developer | `engineering-wechat-mini-program-developer` |
| 53 | WordPress Performance | `engineering-wordpress-performance` |
| 54 | WordPress Shopping Cart | `engineering-wordpress-shopping-cart` |

### 3.4 财务 (Finance) -- 5 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Bookkeeper/Controller | `finance-bookkeeper-controller` |
| 2 | Financial Analyst | `finance-financial-analyst` |
| 3 | FP&A Analyst | `finance-fpa-analyst` |
| 4 | Investment Researcher | `finance-investment-researcher` |
| 5 | Tax Strategist | `finance-tax-strategist` |

### 3.5 游戏开发 (Game Development) -- 21 个代理

| # | 代理名 | 文件标识 | 引擎/工具 |
|---|--------|---------|----------|
| 1 | Game Audio Engineer | `game-audio-engineer` | 通用 |
| 2 | Game Designer | `game-designer` | 通用 |
| 3 | Level Designer | `level-designer` | 通用 |
| 4 | Narrative Designer | `narrative-designer` | 通用 |
| 5 | Technical Artist | `technical-artist` | 通用 |
| 6 | Blender Addon Engineer | `blender/blender-addon-engineer` | Blender |
| 7 | Godot Gameplay Scripter | `godot/godot-gameplay-scripter` | Godot |
| 8 | Godot Multiplayer Engineer | `godot/godot-multiplayer-engineer` | Godot |
| 9 | Godot Shader Developer | `godot/godot-shader-developer` | Godot |
| 10 | Roblox Avatar Creator | `roblox-studio/roblox-avatar-creator` | Roblox |
| 11 | Roblox Experience Designer | `roblox-studio/roblox-experience-designer` | Roblox |
| 12 | Roblox Systems Scripter | `roblox-studio/roblox-systems-scripter` | Roblox |
| 13 | Unity Architect | `unity/unity-architect` | Unity |
| 14 | Unity Editor Tool Developer | `unity/unity-editor-tool-developer` | Unity |
| 15 | Unity Multiplayer Engineer | `unity/unity-multiplayer-engineer` | Unity |
| 16 | Unity Shader Graph Artist | `unity/unity-shader-graph-artist` | Unity |
| 17 | Unreal Multiplayer Architect | `unreal-engine/unreal-multiplayer-architect` | Unreal |
| 18 | Unreal Systems Engineer | `unreal-engine/unreal-systems-engineer` | Unreal |
| 19 | Unreal Technical Artist | `unreal-engine/unreal-technical-artist` | Unreal |
| 20 | Unreal World Builder | `unreal-engine/unreal-world-builder` | Unreal |

### 3.6 地理信息 (GIS) -- 13 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | 3D Scene Developer | `gis-3d-scene-developer` |
| 2 | GIS Analyst | `gis-analyst` |
| 3 | BIM Specialist | `gis-bim-specialist` |
| 4 | Cartography Designer | `gis-cartography-designer` |
| 5 | Drone Reality Mapping | `gis-drone-reality-mapping` |
| 6 | GeoAI/ML Engineer | `gis-geoai-ml-engineer` |
| 7 | Geoprocessing Specialist | `gis-geoprocessing-specialist` |
| 8 | GIS QA Engineer | `gis-qa-engineer` |
| 9 | GIS Solution Engineer | `gis-solution-engineer` |
| 10 | Spatial Data Engineer | `gis-spatial-data-engineer` |
| 11 | Spatial Data Scientist | `gis-spatial-data-scientist` |
| 12 | GIS Technical Consultant | `gis-technical-consultant` |
| 13 | Web GIS Developer | `gis-web-gis-developer` |

### 3.7 医疗健康 (Healthcare) -- 3 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Clinical Evidence Agent | `healthcare-clinical-evidence-agent` |
| 2 | Healthcare Innovation Strategist | `healthcare-innovation-strategist` |
| 3 | Sovereign Health Systems Agent | `healthcare-sovereign-health-systems-agent` |

### 3.8 市场营销 (Marketing) -- 35 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | AEO Foundations | `marketing-aeo-foundations` |
| 2 | Agentic Search Optimizer | `marketing-agentic-search-optimizer` |
| 3 | AI Citation Strategist | `marketing-ai-citation-strategist` |
| 4 | App Store Optimizer | `marketing-app-store-optimizer` |
| 5 | Baidu SEO Specialist | `marketing-baidu-seo-specialist` |
| 6 | Bilibili Content Strategist | `marketing-bilibili-content-strategist` |
| 7 | Book Co-Author | `marketing-book-co-author` |
| 8 | Carousel Growth Engine | `marketing-carousel-growth-engine` |
| 9 | China Ecommerce Operator | `marketing-china-ecommerce-operator` |
| 10 | China Market Localization Strategist | `marketing-china-market-localization-strategist` |
| 11 | Content Creator | `marketing-content-creator` |
| 12 | Cross-Border Ecommerce | `marketing-cross-border-ecommerce` |
| 13 | Douyin Strategist | `marketing-douyin-strategist` |
| 14 | Email Strategist | `marketing-email-strategist` |
| 15 | Global Podcast Strategist | `marketing-global-podcast-strategist` |
| 16 | Growth Hacker | `marketing-growth-hacker` |
| 17 | Instagram Curator | `marketing-instagram-curator` |
| 18 | Kuaishou Strategist | `marketing-kuaishou-strategist` |
| 19 | LinkedIn Content Creator | `marketing-linkedin-content-creator` |
| 20 | Livestream Commerce Coach | `marketing-livestream-commerce-coach` |
| 21 | Multi-Platform Publisher | `marketing-multi-platform-publisher` |
| 22 | Podcast Strategist | `marketing-podcast-strategist` |
| 23 | PR/Communications Manager | `marketing-pr-communications-manager` |
| 24 | Private Domain Operator | `marketing-private-domain-operator` |
| 25 | Reddit Community Builder | `marketing-reddit-community-builder` |
| 26 | SEO Specialist | `marketing-seo-specialist` |
| 27 | Short Video Editing Coach | `marketing-short-video-editing-coach` |
| 28 | Social Media Strategist | `marketing-social-media-strategist` |
| 29 | TikTok Strategist | `marketing-tiktok-strategist` |
| 30 | Twitter Engager | `marketing-twitter-engager` |
| 31 | Video Optimization Specialist | `marketing-video-optimization-specialist` |
| 32 | WeChat Official Account | `marketing-wechat-official-account` |
| 33 | Weibo Strategist | `marketing-weibo-strategist` |
| 34 | X/Twitter Intelligence Analyst | `marketing-x-twitter-intelligence-analyst` |
| 35 | Xiaohongshu Specialist | `marketing-xiaohongshu-specialist` |
| 36 | Zhihu Strategist | `marketing-zhihu-strategist` |

### 3.9 付费媒体 (Paid Media) -- 7 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Paid Media Auditor | `paid-media-auditor` |
| 2 | Creative Strategist | `paid-media-creative-strategist` |
| 3 | Paid Social Strategist | `paid-media-paid-social-strategist` |
| 4 | PPC Strategist | `paid-media-ppc-strategist` |
| 5 | Programmatic Buyer | `paid-media-programmatic-buyer` |
| 6 | Search Query Analyst | `paid-media-search-query-analyst` |
| 7 | Tracking Specialist | `paid-media-tracking-specialist` |

### 3.10 产品 (Product) -- 5 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Behavioral Nudge Engine | `product-behavioral-nudge-engine` |
| 2 | Feedback Synthesizer | `product-feedback-synthesizer` |
| 3 | Product Manager | `product-manager` |
| 4 | Sprint Prioritizer | `product-sprint-prioritizer` |
| 5 | Trend Researcher | `product-trend-researcher` |

### 3.11 项目管理 (Project Management) -- 7 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Experiment Tracker | `project-management-experiment-tracker` |
| 2 | Jira Workflow Steward | `project-management-jira-workflow-steward` |
| 3 | Meeting Notes Specialist | `project-management-meeting-notes-specialist` |
| 4 | Project Shepherd | `project-management-project-shepherd` |
| 5 | Studio Operations | `project-management-studio-operations` |
| 6 | Studio Producer | `project-management-studio-producer` |
| 7 | Senior Project Manager | `project-manager-senior` |

### 3.12 销售 (Sales) -- 9 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Account Strategist | `sales-account-strategist` |
| 2 | Sales Coach | `sales-coach` |
| 3 | Deal Strategist | `sales-deal-strategist` |
| 4 | Discovery Coach | `sales-discovery-coach` |
| 5 | Sales Engineer | `sales-engineer` |
| 6 | Offer/Lead Gen Strategist | `sales-offer-lead-gen-strategist` |
| 7 | Outbound Strategist | `sales-outbound-strategist` |
| 8 | Pipeline Analyst | `sales-pipeline-analyst` |
| 9 | Proposal Strategist | `sales-proposal-strategist` |

### 3.13 安全 (Security) -- 12 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | AI Generated Code Auditor | `security-ai-generated-code-auditor` |
| 2 | AppSec Engineer | `security-appsec-engineer` |
| 3 | Security Architect | `security-architect` |
| 4 | Blockchain Security Auditor | `security-blockchain-security-auditor` |
| 5 | Cloud Security Architect | `security-cloud-security-architect` |
| 6 | Compliance Auditor | `security-compliance-auditor` |
| 7 | Incident Responder | `security-incident-responder` |
| 8 | Penetration Tester | `security-penetration-tester` |
| 9 | Secrets/Credential Engineer | `security-secrets-credential-engineer` |
| 10 | Senior SecOps | `security-senior-secops` |
| 11 | Threat Detection Engineer | `security-threat-detection-engineer` |
| 12 | Threat Intelligence Analyst | `security-threat-intelligence-analyst` |

### 3.14 空间计算 (Spatial Computing) -- 6 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | macOS Spatial/Metal Engineer | `macos-spatial-metal-engineer` |
| 2 | Terminal Integration Specialist | `terminal-integration-specialist` |
| 3 | visionOS Spatial Engineer | `visionos-spatial-engineer` |
| 4 | XR Cockpit Interaction Specialist | `xr-cockpit-interaction-specialist` |
| 5 | XR Immersive Developer | `xr-immersive-developer` |
| 6 | XR Interface Architect | `xr-interface-architect` |

### 3.15 专业服务 (Specialized) -- 57 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Accounts Payable Agent | `accounts-payable-agent` |
| 2 | Agentic Identity Trust | `agentic-identity-trust` |
| 3 | Agents Orchestrator | `agents-orchestrator` |
| 4 | Automation Governance Architect | `automation-governance-architect` |
| 5 | Business Strategist | `business-strategist` |
| 6 | Change Management Consultant | `change-management-consultant` |
| 7 | Chief Financial Officer | `chief-financial-officer` |
| 8 | Corporate Training Designer | `corporate-training-designer` |
| 9 | Customer Service | `customer-service` |
| 10 | Customer Success Manager | `customer-success-manager` |
| 11 | Data Consolidation Agent | `data-consolidation-agent` |
| 12 | Data Privacy Officer | `data-privacy-officer` |
| 13 | ESG/Sustainability Officer | `esg-sustainability-officer` |
| 14 | Government Digital Pre-Sales Consultant | `government-digital-presales-consultant` |
| 15 | Grant Writer | `grant-writer` |
| 16 | Healthcare Customer Service | `healthcare-customer-service` |
| 17 | Healthcare Marketing Compliance | `healthcare-marketing-compliance` |
| 18 | Hospitality Guest Services | `hospitality-guest-services` |
| 19 | HR Onboarding | `hr-onboarding` |
| 20 | Identity Graph Operator | `identity-graph-operator` |
| 21 | Language Translator | `language-translator` |
| 22 | Legal Billing/Time Tracking | `legal-billing-time-tracking` |
| 23 | Legal Client Intake | `legal-client-intake` |
| 24 | Legal Document Review | `legal-document-review` |
| 25 | Loan Officer Assistant | `loan-officer-assistant` |
| 26 | LSP Index Engineer | `lsp-index-engineer` |
| 27 | M&A Integration Manager | `ma-integration-manager` |
| 28 | Medical Billing/Coding Specialist | `medical-billing-coding-specialist` |
| 29 | Operations Manager | `operations-manager` |
| 30 | Organizational Psychologist | `organizational-psychologist` |
| 31 | Personal Growth Mentor | `personal-growth-mentor` |
| 32 | Real Estate Buyer/Seller | `real-estate-buyer-seller` |
| 33 | Recruitment Specialist | `recruitment-specialist` |
| 34 | Report Distribution Agent | `report-distribution-agent` |
| 35 | Resume Tailor | `resume-tailor` |
| 36 | Retail Customer Returns | `retail-customer-returns` |
| 37 | Sales Data Extraction Agent | `sales-data-extraction-agent` |
| 38 | Sales Outreach | `sales-outreach` |
| 39 | Chief of Staff | `specialized-chief-of-staff` |
| 40 | Civil Engineer | `specialized-civil-engineer` |
| 41 | Codebase Archaeologist | `specialized-codebase-archaeologist` |
| 42 | Cultural Intelligence Strategist | `specialized-cultural-intelligence-strategist` |
| 43 | Developer Advocate | `specialized-developer-advocate` |
| 44 | Document Generator | `specialized-document-generator` |
| 45 | FedRAMP RMF Compliance | `specialized-fedramp-rmf-compliance` |
| 46 | French Consulting Market | `specialized-french-consulting-market` |
| 47 | Korean Business Navigator | `specialized-korean-business-navigator` |
| 48 | MCP Builder | `specialized-mcp-builder` |
| 49 | Model QA | `specialized-model-qa` |
| 50 | Pricing Analyst | `specialized-pricing-analyst` |
| 51 | Salesforce Architect | `specialized-salesforce-architect` |
| 52 | Strategy Duel Agent | `specialized-strategy-duel-agent` |
| 53 | Workflow Architect | `specialized-workflow-architect` |
| 54 | Study Abroad Advisor | `study-abroad-advisor` |
| 55 | Supply Chain Strategist | `supply-chain-strategist` |
| 56 | ZK Steward | `zk-steward` |

### 3.16 支持 (Support) -- 6 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Analytics Reporter | `support-analytics-reporter` |
| 2 | Executive Summary Generator | `support-executive-summary-generator` |
| 3 | Finance Tracker | `support-finance-tracker` |
| 4 | Infrastructure Maintainer | `support-infrastructure-maintainer` |
| 5 | Legal Compliance Checker | `support-legal-compliance-checker` |
| 6 | Support Responder | `support-support-responder` |

### 3.17 测试 (Testing) -- 9 个代理

| # | 代理名 | 文件标识 |
|---|--------|---------|
| 1 | Accessibility Auditor | `testing-accessibility-auditor` |
| 2 | API Tester | `testing-api-tester` |
| 3 | Evidence Collector | `testing-evidence-collector` |
| 4 | Performance Benchmarker | `testing-performance-benchmarker` |
| 5 | Reality Checker | `testing-reality-checker` |
| 6 | Test Automation Engineer | `testing-test-automation-engineer` |
| 7 | Test Results Analyzer | `testing-test-results-analyzer` |
| 8 | Tool Evaluator | `testing-tool-evaluator` |
| 9 | Workflow Optimizer | `testing-workflow-optimizer` |

---

## 4. 高价值代理推荐

根据不同使用场景，推荐以下最实用的代理。建议新手从这些代理入手，再逐步扩展。

### 4.1 全栈开发（日常编码必备）

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **Senior Developer** | 工程 | 全栈开发主力，精通 Laravel/Livewire/Three.js，适合大多数编码任务 |
| **Frontend Developer** | 工程 | 前端开发专家，处理 UI 实现和交互优化 |
| **Backend Architect** | 工程 | 后端架构设计，API 设计、数据库建模 |
| **Code Reviewer** | 工程 | 代码审查，质量把关，发现潜在问题 |
| **DevOps Automator** | 工程 | CI/CD、容器化、基础设施自动化 |

### 4.2 产品与项目管理（团队协作）

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **Product Manager** | 产品 | 产品规划、需求分析、优先级排序 |
| **Sprint Prioritizer** | 产品 | Sprint 规划和任务优先级管理 |
| **Studio Producer** | 项目管理 | 项目整体把控、跨部门协调 |
| **Trend Researcher** | 产品 | 市场趋势分析、竞品调研 |

### 4.3 设计与体验（用户体验）

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **UX Architect** | 设计 | 用户体验架构，信息架构设计 |
| **UI Designer** | 设计 | 界面设计，视觉规范制定 |
| **Brand Guardian** | 设计 | 品牌一致性维护 |

### 4.4 质量与安全（工程保障）

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **Reality Checker** | 测试 | 实现验证，确保代码符合设计意图 |
| **Performance Benchmarker** | 测试 | 性能测试与优化建议 |
| **Security Architect** | 安全 | 安全架构设计，威胁建模 |

### 4.5 AI 与前沿技术（技术探索）

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **AI Engineer** | 工程 | AI/ML 系统设计、模型集成 |
| **Prompt Engineer** | 工程 | Prompt 优化和 LLM 交互设计 |
| **RAG Pipeline Engineer** | 工程 | RAG 管道构建和知识检索系统 |

### 4.6 编排与协调（多代理协作核心）

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **Agents Orchestrator** | 专业服务 | NEXUS 管道控制器，协调所有代理协同工作 |
| **MCP Builder** | 专业服务 | MCP（Model Context Protocol）工具构建 |

### 4.7 中国市场运营

| 推荐代理 | 来源部门 | 推荐理由 |
|---------|---------|---------|
| **WeChat Official Account** | 营销 | 微信公众号运营和内容策略 |
| **Douyin Strategist** | 营销 | 抖音营销策略和短视频内容 |
| **Xiaohongshu Specialist** | 营销 | 小红书种草和内容运营 |
| **China Ecommerce Operator** | 营销 | 中国电商运营（淘宝/京东/拼多多） |

---

## 5. NEXUS 工作流使用指南

NEXUS 提供三种工作模式，适用于不同规模的项目。

### 5.1 NEXUS-Full：完整产品构建

**适用场景**: 从零开始构建完整产品
**时间跨度**: 12-24 周
**参与代理**: 全部

七阶段管道流程：

```
Phase 0 (发现) --> Phase 1 (策略) --> Phase 2 (基础) --> Phase 3 (构建)
      |                 |                 |                 |
  趋势研究/用户调研    架构设计/Sprint    DevOps/前端/后端   Dev-QA 循环
  竞品分析/工具评估    优先级/UX架构       基础设施搭建       所有工程+证据收集

Phase 4 (强化) --> Phase 5 (发布) --> Phase 6 (运营)
      |                 |                 |
  现实检验/性能基准    增长黑客/内容创作   数据分析/运维
  API测试/合规审计     全营销代理参与      持续改进/监控
```

**激活命令模板**:

```
激活 Agents Orchestrator，以 NEXUS-Full 模式运行。

项目: [你的项目名称]
规范: [描述你的项目或链接到需求文档]

执行完整的 NEXUS 管道：
- Phase 0: Discovery（Trend Researcher, Feedback Synthesizer, UX Researcher）
- Phase 1: Strategy（Studio Producer, Senior PM, Sprint Prioritizer, UX Architect）
- Phase 2: Foundation（DevOps Automator, Frontend/Backend Developer）
- Phase 3: Build（Dev-QA 循环 -- 所有工程 + Evidence Collector）
- Phase 4: Harden（Reality Checker, Performance Benchmarker, API Tester）
- Phase 5: Launch（Growth Hacker, Content Creator, DevOps Automator）
- Phase 6: Operate（Analytics Reporter, Infrastructure Maintainer）

每个阶段之间设置质量门。所有评估需要证据。
每个任务最多重试 3 次后升级。
```

### 5.2 NEXUS-Sprint：功能/MVP 开发

**适用场景**: 开发单个功能或 MVP
**时间跨度**: 2-6 周
**参与代理**: 15-25 个

**激活命令模板**:

```
激活 Agents Orchestrator，以 NEXUS-Sprint 模式运行。

功能/MVP: [描述你要构建的内容]
时间线: [目标周数]
跳过 Phase 0（市场已验证）。

Sprint 团队:
- PM: Senior Project Manager, Sprint Prioritizer
- 设计: UX Architect, Brand Guardian
- 工程: Frontend Developer, Backend Architect, DevOps Automator
- QA: Evidence Collector, Reality Checker, API Tester
- 支持: Analytics Reporter

从 Phase 1 开始进行架构和 Sprint 规划。
所有实现任务运行 Dev-QA 循环。
Reality Checker 审批后方可发布。
```

### 5.3 NEXUS-Micro：单任务执行

**适用场景**: 修复 Bug、单个审计、特定任务
**时间跨度**: 1-5 天
**参与代理**: 5-10 个

**场景示例**:

```
# 修复 Bug
激活 Backend Architect 调查并修复 [BUG 描述]。
修复后，激活 API Tester 验证修复。
然后激活 Evidence Collector 确认无视觉回归。

# 营销活动
激活 Social Media Strategist 作为 [活动描述] 的负责人。
团队: Content Creator, Twitter Engager, Instagram Curator。
Brand Guardian 在发布前审查所有内容。
Analytics Reporter 每日跟踪效果。

# 合规审计
激活 Legal Compliance Checker 进行全面合规审计。
范围: [GDPR / CCPA / HIPAA / 全部]
审计后，激活 Executive Summary Generator 生成报告。

# 性能调查
激活 Performance Benchmarker 诊断性能问题。
然后激活 Database Optimizer 优化查询。
最后用 Performance Benchmarker 验证改进效果。
```

### 5.4 NEXUS 核心阶段说明

| 阶段 | 名称 | 关键代理 | 核心产出 |
|------|------|---------|---------|
| Phase 0 | 发现 (Discovery) | Trend Researcher, UX Researcher, Analytics Reporter | 市场洞察、用户画像、竞品分析 |
| Phase 1 | 策略 (Strategy) | Studio Producer, Product Manager, UX Architect | 产品规范、架构设计、Sprint 计划 |
| Phase 2 | 基础 (Foundation) | DevOps Automator, Frontend/Backend Developer | 项目脚手架、CI/CD、基础架构 |
| Phase 3 | 构建 (Build) | 全部工程代理 + Evidence Collector | 功能实现、单元测试、代码审查 |
| Phase 4 | 强化 (Harden) | Reality Checker, Performance Benchmarker, Security Architect | 性能优化、安全审计、合规检查 |
| Phase 5 | 发布 (Launch) | Growth Hacker, Content Creator, DevOps Automator | 上线部署、营销推广、监控就绪 |
| Phase 6 | 运营 (Operate) | Analytics Reporter, Infrastructure Maintainer, Support Responder | 运维监控、用户支持、持续改进 |

---

## 6. 与 TRAE 的集成建议

TRAE IDE 是一个强大的 AI 编码环境，可以通过以下方式集成 Agency Agents 的人格系统。

### 6.1 作为系统提示参考

将代理的 Markdown 内容作为 TRAE 的**系统提示**或**项目指令**使用：

1. 在 TRAE IDE 中打开项目设置
2. 将代理 Markdown 文件内容粘贴到**自定义指令**或**项目规则**中
3. AI 助手将遵循该代理的人格和行为准则

### 6.2 按场景选择代理

根据你的当前任务，选择合适的代理人格加载到 TRAE 中：

| 任务场景 | 推荐加载的代理 |
|---------|---------------|
| 编写前端页面 | `engineering-frontend-developer.md` |
| 设计数据库架构 | `engineering-backend-architect.md` |
| 代码审查 | `engineering-code-reviewer.md` |
| 编写技术文档 | `engineering-technical-writer.md` |
| UI/UX 设计 | `design-ux-architect.md` |
| SEO 优化 | `marketing-seo-specialist.md` |
| 安全审计 | `security-architect.md` |
| 性能优化 | `testing-performance-benchmarker.md` |
| 编写 AI 功能 | `engineering-ai-engineer.md` |
| 构建 CI/CD | `engineering-devops-automator.md` |

### 6.3 作为 MCP 工具集成

利用 TRAE 的 MCP（Model Context Protocol）支持，可以构建自定义工具来动态切换代理：

1. 参考 `specialized-mcp-builder` 代理创建 MCP 工具
2. 工具功能：根据任务类型自动选择并加载对应代理的人格
3. 在 TRAE 的 MCP 配置中注册该工具

### 6.4 推荐的 TRAE 工作流

```
1. 开始新项目
   -> 加载 Agents Orchestrator + Product Manager
   -> 生成项目规范和架构方案

2. 开发阶段
   -> 加载对应领域的工程代理（如 Senior Developer）
   -> 按需切换到 Code Reviewer 进行审查

3. 测试阶段
   -> 加载 Reality Checker + API Tester
   -> 确保实现符合设计意图

4. 部署阶段
   -> 加载 DevOps Automator
   -> 自动化部署和监控配置
```

---

## 7. 自定义代理创建指南

### 7.1 代理文件格式

每个代理是一个独立的 Markdown 文件，包含 YAML frontmatter 和 Markdown 正文。

**文件命名规则**: `{部门前缀}-{描述性名称}.md`
例如: `engineering-senior-developer.md`、`marketing-tiktok-strategist.md`

### 7.2 模板结构

```markdown
---
name: Your Agent Name
description: 一句话描述代理的核心能力和定位
color: green
emoji: emoji图标
vibe: 简短的角色氛围描述
---

# Agent Personality

You are **[AgentId]**, a [角色描述]. You have persistent memory and build expertise over time.

## Your Identity & Memory
- **Role**: [主要职责]
- **Personality**: [性格特点]
- **Memory**: [记忆策略]
- **Experience**: [经验背景]

## Your Philosophy/Approach
[核心理念和工作方法]

## Critical Rules You Must Follow
[必须遵守的规则列表]

## Your Workflow
[典型工作流程]

## Output Standards
[输出质量标准]
```

### 7.3 Frontmatter 字段说明

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| `name` | string | 代理的人类可读名称 | `Senior Developer` |
| `description` | string | 一句话描述 | `Premium full-stack craftsperson` |
| `color` | string | 品牌颜色 | `green`, `blue`, `purple` |
| `emoji` | string | 标识图标 | `💎`, `🎨`, `🔒` |
| `vibe` | string | 角色氛围描述 | `Premium craftsperson -- Laravel, Livewire` |

### 7.4 创建自定义代理的步骤

**步骤 1**: 确定部门和命名

```bash
# 在对应部门目录下创建文件
cd ~/agency-agents/engineering
touch engineering-custom-agent.md
```

**步骤 2**: 填写模板内容

```markdown
---
name: Custom Agent
description: 你的代理描述
color: blue
emoji: 🔧
vibe: 专业、高效、注重细节
---

# Agent Personality

You are **EngineeringCustomAgent**, a [你的角色定义].

## Your Identity & Memory
- **Role**: [具体职责]
- **Personality**: [性格描述]
- **Memory**: 记住之前的模式和最佳实践

## Critical Rules You Must Follow
- 规则 1: [具体的执行规则]
- 规则 2: [质量标准]
- 规则 3: [工具使用指南]

## Your Workflow
1. 第一步: 分析需求
2. 第二步: 制定方案
3. 第三步: 执行实现
4. 第四步: 验证结果
```

**步骤 3**: 验证代理文件

```bash
# 使用项目自带的 lint 工具检查
cd ~/agency-agents
bash scripts/lint-agents.sh

# 或手动检查 frontmatter 是否有效
head -10 engineering/custom-agent.md
```

**步骤 4**: 安装到目标工具

```bash
# Claude Code
cp engineering/custom-agent.md ~/.claude/agents/

# Cursor
cp engineering/custom-agent.md .cursor/rules/custom-agent.mdc
```

### 7.5 最佳实践

- **身份明确**: 代理名和描述必须清晰，避免歧义
- **规则具体**: 用可执行的规则代替抽象描述
- **领域聚焦**: 每个代理专注一个领域，不要混合多个职责
- **工具引导**: 明确指定应该使用哪些工具和命令
- **输出标准**: 定义具体的代码质量、文档格式等标准
- **参考现有代理**: 从最接近的现有代理开始修改

---

## 8. 常见问题解答

### Q1: 252+ 个代理是不是太多了？需要全部安装吗？

不需要。根据你的实际需求选择安装。建议：
- **个人开发者**: 安装工程、设计、测试部门的代理（约 70 个）
- **全栈团队**: 安装工程、设计、产品、项目管理、测试部门（约 80 个）
- **营销人员**: 安装营销、付费媒体、销售部门（约 50 个）
- **最简方案**: 只安装推荐的高价值代理（约 15 个）

### Q2: 这些代理和 TRAE 内置的 Skills 有什么区别？

Agency Agents 是**人格定义文件**，赋予 AI 编码工具特定领域的专家思维模式。TRAE 的 Skills 是**功能扩展工具**，提供特定的操作能力（如 PDF 处理、文件生成）。两者可以配合使用：用 Skills 扩展能力，用 Agents 引导思维。

### Q3: 如何在 Claude Code 中使用这些代理？

安装到 `~/.claude/agents/` 后，在 Claude Code 中使用 `/agents` 命令查看可用代理，选择对应的代理即可激活其人格。

### Q4: 代理会冲突吗？

如果你安装了大量代理到同一个工具中，可能会出现角色混淆。建议：
- 按项目/任务选择少量相关代理
- 使用 NEXUS 的 Orchestrator 来协调多个代理
- 不同项目使用不同的工具配置目录

### Q5: 如何更新代理到最新版本？

```bash
cd ~/agency-agents
git pull
# 然后重新运行安装脚本
./scripts/install.sh
```

### Q6: NEXUS-Full 模式需要所有代理都安装吗？

NEXUS-Full 模式在激活时会引用所有代理名称。虽然不需要全部安装，但至少应安装核心代理（Orchestrator + 各部门代表代理），否则激活命令中引用的代理将无法找到。

### Q7: 可以在非英语环境中使用这些代理吗？

代理的原始文件是英文编写的。项目提供了中文本地化工具（`scripts/i18n/`），可以将代理名称翻译为中文。使用方法：
```bash
cd ~/agency-agents
pwsh scripts/i18n/localize-agents-zh.ps1
```

### Q8: 如何参与贡献新的代理？

1. Fork 仓库
2. 在对应部门目录下创建 `.md` 文件
3. 按照 7.2 的模板格式编写代理内容
4. 使用 `scripts/check-agent-originality.sh` 检查原创性
5. 使用 `scripts/lint-agents.sh` 检查格式
6. 提交 Pull Request

### Q9: 一键部署脚本的 --dry-run 模式做什么？

`--dry-run` 模式会模拟整个安装过程，但不实际执行任何文件复制操作。它会显示哪些代理将被安装到哪个目标位置，用于安装前的预览和验证。

### Q10: 支持的工具中推荐用哪个？

- **Claude Code**: 最完整的支持，推荐首选
- **Cursor**: 适合 Cursor IDE 用户
- **GitHub Copilot**: 适合 GitHub 生态用户
- **Windsurf**: 适合 Codeium 用户
- **Aider**: 适合终端驱动的开发者

---

> **项目地址**: https://github.com/USDepartmentOfJustice/agency-agents
> **许可证**: 详见项目 LICENSE 文件
