---
title: 高星考点梳理项目 · 三库对照与融会贯通
date: 2026-12-04
status: done
---

# 高星考点梳理项目 · 三库对照与融会贯通

> 搜索：三路分开（备考知识点整理 / 考试考前突击考点整理 / 知识点标签考点梳理），WebSearch 找候选，GitHub API 逐一手核实 star。
> fork：`huanweide/CS-Notes`、`huanweide/zju-icicles`、`huanweide/system-design-primer`（走 gh CLI，MCP token 无 fork scope 403）。
> clone：走 7890 代理；SSH clone 卡死、直连 HTTPS 连接重置、代理 + HTTPS 成功。zju 仓库过大只能稀疏 checkout。

## 一、三库一手数据

| 项目 | Star | Fork | 更新 | 定位 |
|---|---:|---:|---|---|
| `donnemartin/system-design-primer` | 379,298 | 59,457 | 2026-12-04 | 知识点索引 + **Anki 卡片（apkg）** + 分主题组织 |
| `CyC2018/CS-Notes` | 186,649 | 50,560 | 2026-12-04 | 知识点按主题整理 + **4 条按天排的学习路线** |
| `QSCTech/zju-icicles` | 41,471 | 9,574 | 2026-12-04 | 课程资料共享，按课程名分目录（200+ 门课） |
| `PKUanonym/REKCARC-TSC-UHT` | 38,147 | 7,851 | 2026-12-04 | 清华 CS 课程攻略 + 考试策略（未 fork：资料型，无代码可学） |
| `ankitects/anki` | 33,240 | 3,477 | 2026-12-04 | SRS 算法正本（未 fork：我们只要算法，读文档够） |
| `SSHeRun/CS-Xmind-Note` | 10,882 | 2,093 | 2026-12-04 | 408 思维导图 + 笔记（未 fork：导图契约已锁死） |

## 二、融会贯通：三条可搬的结构

### 1. CS-Notes 的「按天排路线」= 我们缺的一环

它的 4 条路线不是简单列知识点，每条**把笔记按天排好**，每天固定三件事：

```
每天 1~2 小时：
  ① 读一段笔记（当天主题 + 必学小节，带锚点链接）
  ② 回答 3 个自测题（先口述 1~2 分钟，再展开参考要点核对）
  ③ 做 2 道算法题（限时 30 分钟，按面试顺序：暴力解→复杂度→瓶颈→优化→代码）
```

关键细节（原话）：
- 「每天先不看笔记，把 3 个自测题各口述 1～2 分钟，再展开参考要点核对，答得不完整的读链接的小节」——**先测后学**，不是先学后测。
- 参考要点用 `<details>` 折叠，**先答后揭**，和我们课堂的零反馈地基同构。
- 每天结尾有「明天：第 N 天，主题（小节列表）」——**下一屏预告**，正是 PPT 式翻页的节奏。
- 「面试冲刺」路线适合 2~3 周，`每天 3 个最常考的知识点`，覆盖约 40 考点。

**搬到我们这儿**：课堂现在是一屏一个知识点，但没有「按天/按讲排的节奏表」。可以在章顶部加一个「本次课表」：今天过 N 个知识点，每个知识点 ①讲解 ②自测 ③题，完事给下一讲预告。这正是你说的"一个知识点一个知识点过，掌握度随进度爬升"。

### 2. CS-Notes 的自测题格式 = 我们的"自问自答"该长这样

我们的自问自答现在只有 3 个 prompt（是什么/怎么考/易错），学生写完点"对照资料"。CS-Notes 的做法更硬：

```
自测：
1. HashMap 的 put() 过程是怎样的？什么时候扩容、什么时候转成红黑树？（见[put 操作](链接)）
2. ConcurrentHashMap 怎样保证线程安全？JDK 1.7 和 1.8 有什么区别？（见[JDK 1.8 的改动](链接)）

<details><summary>参考要点</summary>
1. JDK 1.8：table 为空先 resize()...（完整答案，带数字、带实测）
2. JDK 1.7 用分段锁...（带具体参数：16 个 Segment）
</details>
```

差别：它的答案**带具体数字和实测结论**（"16 个 Segment"、"实测 10 万元素中间插入 1 万次，ArrayList 约 50ms、LinkedList 约 0.8~1 秒"）。我们的 desc 三层是抽象描述，缺这层"数值锚"。

**搬到我们这儿**：自问自答的答案区，除了 desc 三层，还应从题库的 `rationale`/`pitfalls` 抽具体数字塞进去。不新增字段，只换渲染数据来源。

### 3. system-design-primer 的 Anki 卡片 = 我们掌握度的外部校验

它有 3 个 `.apkg`：`System Design.apkg`、`System Design Exercises.apkg`、`OO Design.apkg`。这是**把知识点直接做成可导入 Anki 的卡片包**，用户拿到就能用成熟 SRS 复习。

我们的 `lib/srs.js` 是 Anki 算法的简化版（SM-2 变体）：
```
r=1 → S=0（重来）；r=3 → S=S×2.2；r=4 → 更快
```
Anki 精算得多（FSRS 已迭代到 6.0）。**不 fork Anki**（33k 行 Rust，我们只要算法），但值得把 `.apkg` 导出能力加上——我们的题库已经结构化，导出成 Anki 卡片是低成本高价值。

**搬到我们这儿**：掌握度满格后，除了模拟卷，再给一个「导出 Anki 卡片」按钮。这直接复用已有题库数据，不用新增 LLM 调用。

## 三、验证过的取舍

| 做法 | 结论 |
|---|---|
| fork 高星仓库越多越好 | 错。fork 3 个够了：CS-Notes 学组织、zju 学分类（未深读，资料型）、SDP 学卡片化 |
| 把 Anki fork 过来学算法 | 错。33k star 的 Rust 应用，我们只用 SRS 公式，读文档够 |
| 抄 CS-Notes 的 4 条路线 | 错。那是计算机面试路线，我们的是大学物理/理论力学。抄**结构**（按天排 + 先测后学 + details 折叠 + 明日预告），不抄内容 |
| 照搬 zju 的课程目录分类 | 错。200+ 课程名是资料组织，我们是 LLM 分析出的知识点树，两套逻辑 |

## 四、前提证伪：「找完整模板 fork 只改前端」这条路不存在

用户提出：找一个好的模板（基本满足备考需要），全部 fork 当项目，只重构前端、不动后端。
实测证伪：

| 假设 | 实测 | 结论 |
|---|---|---|
| 那三个 fork 是前后端应用 | CS-Notes 无根 `server.js`/`package.json`，是 194 篇 md + Python 静态站构建器；zju 是纯课程 PDF；SDP 是 md + Anki | **错，是内容仓库** |
| 市面有前后端齐全的备考应用模板 | 搜到的 OpenFlash(React19+Spring Boot+PG+FSRS)、QuizFreely(SvelteKit+Go)、Educards(React+Express+SQLite)、FlashPod(Python) 全是**通用闪卡工具**，没有 LLM 整书分析/知识点树/闯关/模拟考 | **错，功能都比我们少** |

结论：没有任何现成模板满足「备考全链路」。拿内容仓库当应用 = 扔掉现有 15 action/LLM/SRS 换静态文档站，是倒退；拿通用闪卡当模板 = 功能更少还要重搭 Java/PG 环境、废掉 30 套门禁与六入口。

**用户拍板路线：保留后端，只重构前端骨架。**

## 五、已融合（原样 copy 的代码）

1. **主题无白闪**：CS-Notes `website/templates/index.html:47-56` 的 head 内同步判主题脚本，原样搬进 `workbench/index.html`。原代码 `body data-theme="light"` 写死会闪白，现改为渲染前 `documentElement.dataset.theme`。判据与 `state.js:63 applyTheme()` 一致：`dark` 或 `system + prefers-dark`。真浏览器验证：设 dark 重载后首帧即 dark。
2. **搜索索引**：CS-Notes `write_search_index`（构建期 hash 索引）改造为 `workbench/src/search-index.mjs`（运行时前端倒排索引）。中文 2-gram + 英文词，标题权重 3、正文 1。实测 106 文档（79 点 + 27 题），搜「高斯定理」命中知识点与题目，点结果跳到对应知识点。
3. **SW**：v38→v41，纳入新增 mjs。

**未做**：CS-Notes 的 Python 静态站构建器（1434 行）原样 copy 了但**不接入**——它是构建期 md→站，我们是动态 workbench，接入等于另起一套。代码留在 `forks/` 供参考。

## 六、下一轮（未做）

1. 课堂章节顶部加「本次课表」：N 个知识点 + 预计时长 + 明日预告 — 来自 CS-Notes 结构。
2. 自问自答答案区从 desc 三层扩展到 `rationale`/`pitfalls`，带具体数字 — 来自 CS-Notes 答案格式。
3. 模拟卷旁加「导出 Anki 卡片」按钮 — 来自 SDP 的 apkg 思路。
