/**
 * aiModule.js — AI 接口与分层叙事 Prompt 系统（比赛冲奖版）
 * ================================================
 * 核心升级：
 * 1. PromptBuilder — 统一构造「分层叙事」提示词
 * 2. generateEvent — 输出统一 JSON 结构（worldFlavor / title / intro / hook / choices）
 * 3. 保留 generateEnemy / generateBalance 不动
 * ================================================
 */

const AIModule = (() => {
  // ── 配置 ──
  const AI_CONFIG = {
    API_URL: 'https://api.openai.com/v1/chat/completions',
    get API_KEY() {
      return localStorage.getItem('openai_api_key') || '__MOCK_KEY__';
    },
    MODEL: 'gpt-4o-mini',
    TEMPERATURE: 0.85,
    MAX_TOKENS: 2048,
  };

  function useMock() {
    return !AI_CONFIG.API_KEY || AI_CONFIG.API_KEY === '__MOCK_KEY__';
  }

  // ── 通用 fetch 调用 ──
  async function callAI(systemPrompt, userPrompt, formatHint) {
    if (useMock()) {
      await new Promise(r => setTimeout(r, 300 + Math.random() * 400));
      throw new Error('MOCK_FALLBACK');
    }

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];
    if (formatHint) {
      messages[0].content += '\n\n' + formatHint;
    }

    try {
      const response = await fetch(AI_CONFIG.API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + AI_CONFIG.API_KEY,
        },
        body: JSON.stringify({
          model: AI_CONFIG.MODEL,
          messages: messages,
          temperature: AI_CONFIG.TEMPERATURE,
          max_tokens: AI_CONFIG.MAX_TOKENS,
        }),
      });
      
      if (!response.ok) {
        throw new Error('API request failed: ' + response.status);
      }
      
      const data = await response.json();
      return data.choices[0].message.content;
    } catch (err) {
      console.warn("[AI Module] API call failed:", err.message);
      throw err;
    }
  }

  // ── 1. generateEvent ──
  async function generateEvent(ctx, difficulty, floor) {
    const systemPrompt = `你是一个 Roguelike 游戏的叙事事件生成器。
根据玩家状态和世界背景，生成一个有趣的冒险事件。

输出格式要求（严格JSON）：
{
  "title": "事件标题",
  "intro": "事件描述（2-3句话）",
  "hook": "紧张点/悬念（1句话）",
  "choices": [
    {
      "text": "选项文本",
      "preview": "预览描述",
      "rewardNarration": "成功时的叙事描述",
      "riskNarration": "失败时的叙事描述",
      "reward": { "hp": 0, "atk": 0, "def": 0, "maxHp": 0, "buffs": {} },
      "risk": { "hp": 0, "atk": 0, "def": 0, "buffs": {} }
    }
  ],
  "theme": "主题名称",
  "worldFlavor": "环境描述"
}`;

    const userPrompt = `玩家状态：
楼层：${floor}
难度：${difficulty}
HP：${ctx.player?.hp || 100}/${ctx.player?.maxHp || 100}
攻击：${ctx.player?.atk || 10}
防御：${ctx.player?.def || 5}
技能：${ctx.player?.skills?.join(', ') || '无'}

生成一个合适的冒险事件。`;

    try {
      const result = await callAI(systemPrompt, userPrompt);
      recordPromptLog("event", [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], result, floor, false);
      
      let parsed;
      try {
        parsed = JSON.parse(result);
      } catch {
        throw new Error('Invalid JSON response');
      }
      return parsed;
    } catch (err) {
      const isMock = (err.message === "MOCK_FALLBACK");
      const fallback = getFallbackEvent(floor, difficulty);
      recordPromptLog("event", [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], fallback, floor, true);
      if (!isMock) {
        console.warn("[AI Module] Event generation failed, using fallback:", err.message);
      }
      return fallback;
    }
  }

  // ── 2. generateEnemy ──
  async function generateEnemy(state, difficulty, type) {
    const floor = state.floor || 1;
    const multMap = { easy: 0.6, normal: 1.0, hard: 1.4, highRisk: 1.2 };
    var mult = multMap[difficulty] || 1.0;
    var baseHp = Math.round((40 + floor * 15) * mult);
    var baseAtk = Math.round((6 + floor * 3) * mult);
    var baseDef = Math.round((2 + floor * 1.5) * mult);

    var names = {
      normal: ['暗影刺客', '食尸鬼', '疯狂法师', '石像守卫', '毒蝎', '蝙蝠群', '史莱姆', '野狼'],
      elite: ['暗影刺客', '食人魔法师', '铁甲骑士', '毒蜥王'],
      boss: ['堕落龙裔', '死灵君主', '深渊守卫', '混沌巨兽'],
    };
    var pool = names[type] || names.normal;
    var name = pool[Math.floor(Math.random() * pool.length)];

    return {
      name: name,
      hp: baseHp,
      atk: baseAtk,
      def: baseDef,
      rewardGold: Math.round((20 + floor * 10) * mult),
      expReward: Math.round((10 + floor * 5) * mult),
      specialAbility: type === 'boss' ? '嗜血狂暴（血量低于30%时攻击翻倍）' : undefined,
    };
  }

  // ── 3. generateBalance ──
  async function generateBalance(difficulty) {
    var systemPrompt = '你是 Roguelike 游戏的数值平衡设计师。根据难度要求，生成一套完整的数值配置。返回严格JSON。';
    var userPrompt = '难度模式：' + difficulty;

    try {
      const result = await callAI(systemPrompt, userPrompt);
      recordPromptLog("balance", [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], result, 0, false);
      return JSON.parse(result);
    } catch (err) {
      var isMock = (err.message === "MOCK_FALLBACK");
      var fb = getMockBalance(difficulty);
      recordPromptLog("balance", [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], fb, 0, true);
      return fb;
    }
  }

  function getMockBalance(difficulty) {
    const presets = {
      easy: { enemyHpMult: 0.60, enemyAtkMult: 0.60, enemyDefMult: 0.60, rewardMult: 0.80, healMult: 1.50, negativeEventWeight: 0.15, positiveEventWeight: 0.50, growthPerFloor: 1.04, riskRewardRatio: 0.60, description: '轻松休闲，低风险' },
      normal: { enemyHpMult: 1.00, enemyAtkMult: 1.00, enemyDefMult: 1.00, rewardMult: 1.00, healMult: 1.00, negativeEventWeight: 0.30, positiveEventWeight: 0.35, growthPerFloor: 1.06, riskRewardRatio: 1.00, description: '标准均衡体验' },
      hard: { enemyHpMult: 1.40, enemyAtkMult: 1.35, enemyDefMult: 1.30, rewardMult: 1.50, healMult: 0.70, negativeEventWeight: 0.45, positiveEventWeight: 0.30, growthPerFloor: 1.10, riskRewardRatio: 1.80, description: '高难度高回报' },
      highRisk: { enemyHpMult: 1.10, enemyAtkMult: 1.20, enemyDefMult: 1.00, rewardMult: 2.20, healMult: 0.50, negativeEventWeight: 0.50, positiveEventWeight: 0.40, growthPerFloor: 1.08, riskRewardRatio: 2.80, description: '高风险高收益' },
    };
    return presets[difficulty] || presets.normal;
  }

  // ── Mock 事件生成器 ──
  function getFallbackEvent(floor, difficulty) {
    const themes = ['遗迹', '商人', '诅咒', '祝福', '灾变', '梦境', '深渊'];
    const theme = themes[Math.floor(Math.random() * themes.length)];
    
    const events = {
      '遗迹': {
        title: '古老遗迹',
        intro: '你发现了一座被遗忘的古老遗迹，墙壁上刻满了神秘的符文。',
        hook: '符文开始发出微弱的光芒...',
        choices: [
          { text: '仔细研究符文', reward: { atk: 2, def: 1 }, risk: {}, preview: '知识就是力量', rewardNarration: '符文的力量融入了你的体内。', riskNarration: '' },
          { text: '直接进入', reward: { hp: 5 }, risk: { hp: 8 }, preview: '冒险总是有代价的', rewardNarration: '你找到了一些有用的物资。', riskNarration: '陷阱触发了！' },
          { text: '绕道离开', reward: { hp: 3 }, risk: {}, preview: '安全第一', rewardNarration: '你选择了更安全的道路。', riskNarration: '' },
        ],
      },
      '商人': {
        title: '神秘商人',
        intro: '一位神秘的商人出现在你面前，他的货物散发着奇异的光芒。',
        hook: '他向你展示了几件特别的物品...',
        choices: [
          { text: '购买武器', reward: { atk: 3 }, risk: { hp: 10 }, preview: '攻击力提升', rewardNarration: '你获得了一把锋利的武器。', riskNarration: '商人收取了你的生命值作为代价。' },
          { text: '购买护甲', reward: { def: 3 }, risk: { hp: 8 }, preview: '防御力提升', rewardNarration: '你穿上了坚固的护甲。', riskNarration: '商人收取了你的生命值作为代价。' },
          { text: '询问信息', reward: { hp: 5 }, risk: {}, preview: '免费情报', rewardNarration: '商人告诉你一些有用的信息。', riskNarration: '' },
        ],
      },
      '诅咒': {
        title: '黑暗祭坛',
        intro: '一座散发着不祥气息的祭坛出现在你面前，上面放着一颗黑色的宝石。',
        hook: '宝石在呼唤你...',
        choices: [
          { text: '触碰宝石', reward: { atk: 5, buffs: { critRate: 0.1 } }, risk: { hp: 15, buffs: { lifesteal: -0.05 } }, preview: '力量与代价', rewardNarration: '黑暗力量涌入你的体内！', riskNarration: '你的生命被黑暗侵蚀...' },
          { text: '摧毁祭坛', reward: { hp: 0 }, risk: { hp: 20 }, preview: '消除威胁', rewardNarration: '祭坛被摧毁了。', riskNarration: '爆炸的冲击波伤害了你。' },
          { text: '快速逃离', reward: {}, risk: {}, preview: '远离危险', rewardNarration: '你逃离了这片危险之地。', riskNarration: '' },
        ],
      },
      '祝福': {
        title: '圣泉',
        intro: '一汪清澈的泉水在月光下闪烁，空气中弥漫着神圣的气息。',
        hook: '泉水似乎在邀请你...',
        choices: [
          { text: '饮用泉水', reward: { hp: 20, maxHp: 5 }, risk: {}, preview: '恢复生命', rewardNarration: '温暖的力量充满了你的身体。', riskNarration: '' },
          { text: '沐浴其中', reward: { def: 2, buffs: { thorns: 0.1 } }, risk: {}, preview: '获得祝福', rewardNarration: '神圣的力量环绕着你。', riskNarration: '' },
          { text: '收集泉水', reward: { hp: 10 }, risk: {}, preview: '带走一些', rewardNarration: '你收集了一些圣水。', riskNarration: '' },
        ],
      },
      '灾变': {
        title: '大地裂缝',
        intro: '地面突然裂开，炽热的岩浆在裂缝中翻滚。',
        hook: '裂缝还在扩大...',
        choices: [
          { text: '冒险跳过去', reward: { atk: 4, def: 2 }, risk: { hp: 15 }, preview: '高风险高回报', rewardNarration: '你成功到达了对面！', riskNarration: '岩浆灼伤了你的脚！' },
          { text: '寻找绕行路线', reward: { hp: 10 }, risk: {}, preview: '安全第一', rewardNarration: '你找到了一条安全的小路。', riskNarration: '' },
          { text: '向裂缝投掷物品', reward: {}, risk: { hp: 5 }, preview: '试探危险', rewardNarration: '物品消失在黑暗中。', riskNarration: '一股热浪袭来！' },
        ],
      },
      '梦境': {
        title: '幻梦之境',
        intro: '你突然发现自己站在一片奇异的梦境之中，周围的一切都在流动。',
        hook: '梦境似乎在回应你的思绪...',
        choices: [
          { text: '探索梦境', reward: { buffs: { critRate: 0.08 } }, risk: { hp: 8 }, preview: '未知的力量', rewardNarration: '你从梦境中获得了启示。', riskNarration: '梦境的力量反噬了你。' },
          { text: '寻找出口', reward: { hp: 5 }, risk: {}, preview: '回到现实', rewardNarration: '你成功逃离了梦境。', riskNarration: '' },
          { text: '与梦境融合', reward: { atk: 2, def: 2 }, risk: { hp: 10 }, preview: '成为梦境的一部分', rewardNarration: '你与梦境融为一体！', riskNarration: '你的部分意识迷失在梦境中...' },
        ],
      },
      '深渊': {
        title: '深渊入口',
        intro: '一个漆黑的洞口出现在你面前，深处传来诡异的低语声。',
        hook: '低语声变得越来越清晰...',
        choices: [
          { text: '深入探索', reward: { atk: 6, buffs: { critRate: 0.12 } }, risk: { hp: 20, buffs: { dodge: -0.05 } }, preview: '直面深渊', rewardNarration: '深渊赐予了你强大的力量！', riskNarration: '你的心智受到了腐蚀...' },
          { text: '封印入口', reward: {}, risk: { hp: 5 }, preview: '消除威胁', rewardNarration: '你成功封印了深渊入口。', riskNarration: '封印的力量消耗了你的体力。' },
          { text: '转身离开', reward: {}, risk: {}, preview: '远离未知', rewardNarration: '你选择了远离这片危险之地。', riskNarration: '' },
        ],
      },
    };

    const event = events[theme] || events['遗迹'];
    return {
      ...event,
      theme: theme,
      worldFlavor: getWorldFlavor(floor),
      choices: event.choices.map(c => ({
        ...c,
        rewardNarration: c.rewardNarration || '一股力量涌入你的体内。',
        riskNarration: c.riskNarration || '代价比你预想的更沉重。',
      })),
    };
  }

  function getWorldFlavor(floor) {
    if (floor <= 3) return '四周弥漫着淡淡的雾气，空气中带着泥土和青草的气息。';
    if (floor <= 5) return '建筑残骸的阴影在暮色中拉长，有什么东西在暗中注视着你。';
    if (floor <= 7) return '墙壁上的苔藓变成了暗紫色，你的脚步回声变得奇怪。';
    if (floor <= 10) return '现实开始扭曲，远处的墙壁在你眨眼时会改变位置。';
    return '世界已经不是你所认知的样子，重力时而倾斜。';
  }

  function buildEventPrompt(ctx, difficulty, floor) {
    return {
      systemPrompt: '你是一个 Roguelike 游戏的叙事事件生成器。',
      userPrompt: `玩家状态：楼层${floor}，难度${difficulty}，HP${ctx.player?.hp || 100}`,
    };
  }

  // ── STEP 7: Prompt 日志系统 ──

  /** @type {Array} 每次 AI 调用完整记录 */
  var _promptLogs = [];

  function recordPromptLog(type, messages, rawOutput, floor, isMock) {
    var entry = {
      type: type,
      timestamp: new Date().toISOString(),
      floor: floor || 0,
      isMock: !!isMock,
      messages: messages.map(function(m) {
        return { role: m.role, content: m.content };
      }),
      inputPrompt: messages.length > 0 ? messages[messages.length - 1].content : "",
      outputJSON: typeof rawOutput === 'string' ? { text: rawOutput } : (rawOutput || {}),
    };
    _promptLogs.push(entry);
    console.log("[PromptLog] " + type + " | floor=" + entry.floor + " | mock=" + entry.isMock);
    console.log("  Input: " + entry.inputPrompt.substring(0, 120) + "…");
    console.log("  Output:", entry.outputJSON);
    try {
      var existing = JSON.parse(localStorage.getItem("promptLog") || "[]");
      existing.push(entry);
      if (existing.length > 500) existing = existing.slice(existing.length - 500);
      localStorage.setItem("promptLog", JSON.stringify(existing));
    } catch(e) {
      console.warn("[PromptLog] localStorage write failed:", e.message);
    }
  }

  function getPromptLogs() {
    return _promptLogs.slice();
  }

  function exportPromptLog() {
    var logs = _promptLogs.slice();
    try {
      var stored = JSON.parse(localStorage.getItem("promptLog") || "[]");
      var existingKeys = {};
      logs.forEach(function(l) { existingKeys[l.timestamp + "_" + l.type] = true; });
      stored.forEach(function(l) {
        var key = l.timestamp + "_" + l.type;
        if (!existingKeys[key]) {
          logs.push(l);
          existingKeys[key] = true;
        }
      });
    } catch(e) {}
    logs.sort(function(a, b) { return a.timestamp < b.timestamp ? -1 : 1; });
    var exportData = {
      version: "1.0",
      exportTime: new Date().toISOString(),
      gameName: "AI驱动动态叙事Roguelike系统",
      totalCalls: logs.length,
      promptLogs: logs,
    };
    var jsonStr = JSON.stringify(exportData, null, 2);
    var blob = new Blob([jsonStr], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "prompt_log_" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return jsonStr;
  }

  function clearPromptLogs() {
    _promptLogs = [];
    localStorage.removeItem("promptLog");
  }

  // ── AI数值配置生成：根据难度+关卡生成完整数值配置 ──
  async function generateDifficultyConfig(difficulty, floor, playerContext) {
    var diffDesc = { easy:'休闲-低风险', normal:'均衡', hard:'困难-高风险高回报', highRisk:'高风险高回报' };
    var desc = diffDesc[difficulty] || '均衡';
    var sp = '你是Roguelike游戏AI数值配置生成器。根据难度和关卡数，生成完整数值配置。返回严格JSON。';
    var up = '关卡：第'+floor+'层 难度：'+difficulty+' '+desc+' HP:'+(playerContext?.player?.hp||100)+' ATK:'+(playerContext?.player?.atk||10);
    try {
      if (useMock()) throw new Error('MOCK_FALLBACK');
      const r = await callAI(sp, up);
      recordPromptLog("difficultyConfig",[{role:"system",content:sp},{role:"user",content:up}],r,floor,false);
      return JSON.parse(r);
    } catch(err) {
      var m = err.message === "MOCK_FALLBACK";
      var fb = getMockDifficultyConfig(difficulty, floor);
      recordPromptLog("difficultyConfig",[{role:"system",content:sp},{role:"user",content:up}],fb,floor,m);
      return fb;
    }
  }
  function getMockDifficultyConfig(difficulty, floor) {
    var base = getMockBalance(difficulty);
    var fg = 1 + (floor - 1) * (base.growthPerFloor - 1);
    return { enemyHpMult: base.enemyHpMult*fg, enemyAtkMult: base.enemyAtkMult*fg, enemyDefMult: base.enemyDefMult*fg, rewardMult: base.rewardMult, healMult: base.healMult, negativeEventWeight: base.negativeEventWeight, positiveEventWeight: base.positiveEventWeight, growthPerFloor: base.growthPerFloor, riskRewardRatio: base.riskRewardRatio, description: base.description+'（第'+floor+'层）' };
  }

  // ── 公开接口 ──
  return {
    generateEvent: generateEvent,
    generateEnemy: generateEnemy,
    generateBalance: generateBalance,
    generateDifficultyConfig: generateDifficultyConfig,
    buildEventPrompt: buildEventPrompt,
    getFallbackEvent: getFallbackEvent,
    getMockBalance: getMockBalance,
    setApiKey: function(key) { localStorage.setItem("openai_api_key", key); },
    getApiKey: function() { return AI_CONFIG.API_KEY; },
    useMock: useMock,
    recordPromptLog: recordPromptLog,
    getPromptLogs: getPromptLogs,
    exportPromptLog: exportPromptLog,
    clearPromptLogs: clearPromptLogs,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = AIModule;
}