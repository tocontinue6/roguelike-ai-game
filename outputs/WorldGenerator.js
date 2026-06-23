/**
 * WorldGenerator.js — 世界叙事生成器
 * ================================================
 * 根据 seed 生成本局游戏的"故事框架"。
 * 包括世界名称、背景故事、势力状态、世界规则、情感基调。
 * ================================================
 */
const WorldGenerator = (() => {
  // ── 内建世界模板池（基于 seed 确定性选取） ──
  const WORLD_TEMPLATES = [
    {
      name: '灰烬王朝',
      backstory: '曾辉煌一时的帝国如今只剩灰烬。国王的最后一个儿子在废墟中醒来，发现自己也已化为亡灵。他记得自己的使命，却忘了自己已经死了多久。',
      law: '亡灵不会真正死亡，战败后会回到最近的安全点重生，但会失去部分记忆（属性）。',
      factions: ['灰烬遗民', '亡灵议会', '虚空观察者'],
      emotion: '压抑',
      bias: { curse: 0.4, merchant: 0.2, combat: 0.5 },
    },
    {
      name: '深渊回廊',
      backstory: '世界的底层出现了一道无法愈合的裂缝，深渊的气息从中涌出，扭曲了周围的一切生物。你在坠落中醒来，发现自己正处在裂缝的边缘——继续下坠，或者攀爬上去。',
      law: '每一层关卡都比上一层更加靠近深渊，敌人的混沌力量会随着深度增加而增强，但深渊也会赋予你禁忌的力量。',
      factions: ['深渊教团', '地表守卫者', '混沌使者'],
      emotion: '恐惧',
      bias: { curse: 0.3, merchant: 0.1, combat: 0.7 },
    },
    {
      name: '镜面迷宫',
      backstory: '世界突然被一面巨大的镜子覆盖，现实与倒影交织。你不知道镜子中的世界是幻象，还是镜外的你才是镜中人的倒影。每一个选择，都可能是镜中你的陷阱。',
      law: '每次选择三选一时，其中一个选项可能来自"镜中自我"——它会给出极为诱人的奖励，但代价也远超表面描述。',
      factions: ['镜中议会', '真实守护者', '镜像猎手'],
      emotion: '混沌',
      bias: { curse: 0.5, merchant: 0.3, combat: 0.4 },
    },
    {
      name: '黄金盛宴',
      backstory: '一座古老的黄金之城出现在地平线上，城门敞开，街道上铺满了金币和宝石。但城中没有一个活人，只有黄金制成的雕像——它们在夜晚会转动头部，追随你的目光。',
      law: '金币和奖励极为丰富，但每一样被带走的宝物都会在城内留下一个诅咒印记。印记累积越多，你离开城市时遇到的反噬就越强。',
      factions: ['黄金守卫', '贪婪旅人', '封印匠人'],
      emotion: '贪婪',
      bias: { curse: 0.6, merchant: 0.5, combat: 0.3 },
    },
    {
      name: '永夜庭园',
      backstory: '太阳已经三百年没有升起了。永恒的夜色中，一座巨大的庭园在黑暗中盛开。夜光植物、荧光蘑菇和磷光蝴蝶照亮了一条条隐秘小径。庭园有自己的意志——它在挑选继承人。',
      law: '生命恢复效果翻倍，但战斗伤害也会转化为同等数值的"夜露"积累在体内。当夜露超过生命值上限时，你会转化为庭园的永久居民。',
      factions: ['庭园守护者', '夜露采集者', '黎明教团'],
      emotion: '神秘',
      bias: { curse: 0.2, merchant: 0.4, combat: 0.4 },
    },
    {
      name: '铁锈纪元',
      backstory: '机械纪元终结后，巨大的钢铁废墟遍布大地。锈蚀的机器仍在执行着早已失去意义的指令。你在一台即将报废的机械中发现了这个世界最后的记录：<人类协议终止>。',
      law: '每关结束时，你可以选择拆除一个敌人的部件来强化自己，但每拆除一个部件，世界的"齿轮"就会偏离一分，终局难度递增。',
      factions: ['锈蚀机械', '生物派系', '数据幽灵'],
      emotion: '崩坏',
      bias: { curse: 0.3, merchant: 0.3, combat: 0.6 },
    },
    {
      name: '风之摇篮',
      backstory: '浮空群岛在暴风中漂流，每一座岛上都居住着一个古老的部族。风是这里唯一的神，它既给予生命也带来毁灭。你被风送到这里，必须找到四座主岛上的风之碎片才能离开。',
      law: '每通过一关，你可以选择改变"风向"——增益某项属性同时削弱另一项。风向会影响后续事件的出现概率。',
      factions: ['风语者部族', '云中商人', '暴风之子'],
      emotion: '轻松',
      bias: { curse: 0.1, merchant: 0.5, combat: 0.3 },
    },
  ];

  // ── 确定性选择器（基于 seed） ──
  function seededRandom(seed) {
    let s = seed;
    return function () {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
  }

  function pickFrom(arr, rand) {
    return arr[Math.floor(rand() * arr.length)];
  }

  // ── 核心函数 ──

  /**
   * 生成本局世界观框架
   * @param {number} seed          - SeedGenerator.generate() 输出
   * @param {string} difficulty    - 难度
   * @param {object} [runProfile]  - DynamicContentDirector 输出的 runProfile（可选，用于加权）
   * @returns {object} world
   */
  function generateWorld(seed, difficulty, runProfile) {
    const rand = seededRandom(seed);
    const template = pickFrom(WORLD_TEMPLATES, rand);

    // 根据难度调整 bias
    const diffMult = {
      easy: 0.7, normal: 1.0, hard: 1.3, highRisk: 1.5,
    };
    const dm = diffMult[difficulty] || 1.0;

    // 如果 Director 提供了推荐 theme，调整权重
    const directorTheme = runProfile?.recommendedTheme;
    let bias = { ...template.bias };
    if (directorTheme) {
      const themeBiasMap = {
        '遗迹': { curse: 0.2, merchant: 0.4, combat: 0.4 },
        '商人': { curse: 0.2, merchant: 0.7, combat: 0.3 },
        '诅咒': { curse: 0.8, merchant: 0.1, combat: 0.4 },
        '祝福': { curse: 0.1, merchant: 0.3, combat: 0.3 },
        '灾变': { curse: 0.3, merchant: 0.1, combat: 0.8 },
        '梦境': { curse: 0.5, merchant: 0.3, combat: 0.3 },
        '深渊': { curse: 0.4, merchant: 0.2, combat: 0.6 },
      };
      const override = themeBiasMap[directorTheme];
      if (override) {
        bias = {
          curse: (bias.curse + override.curse) / 2,
          merchant: (bias.merchant + override.merchant) / 2,
          combat: (bias.combat + override.combat) / 2,
        };
      }
    }

    return {
      seed,
      seedId: seed.toString(16).substring(0, 8).padStart(8, '0'),
      worldName: template.name,
      worldBackstory: template.backstory,
      worldLaw: template.law,
      factionStates: template.factions,
      dominantEmotion: template.emotion,
      eventBias: {
        curseProbability: clamp(bias.curse * dm),
        merchantProbability: clamp(bias.merchant),
        combatIntensity: clamp(bias.combat * dm),
      },
      difficulty,
      generatedAt: Date.now(),
    };
  }

  /**
   * AI 版本的世界生成
   */
  async function generateWorldWithAI(seed, difficulty, runProfile) {
    if (typeof AIModule !== 'undefined' && !AIModule.useMock()) {
      try {
        const systemPrompt = '你是Roguelike世界生成器。使用给定的seed生成本局游戏的"故事框架"。返回严格JSON。';
        const userPrompt = [
          `seed: ${seed}`,
          `difficulty: ${difficulty}`,
          `玩家风格: ${runProfile?.mostUsedStyle || 'balanced'}`,
          `推荐主题: ${runProfile?.recommendedTheme || '默认'}`,
          '',
          '返回JSON:',
          '- worldName: 本局世界名称（2-6字）',
          '- worldBackstory: 50-100字背景故事',
          '- factionStates: ["势力A", "势力B", "崩坏源"]',
          '- worldLaw: 本世界规则（一句话）',
          '- dominantEmotion: 恐惧/贪婪/崩坏/秩序/混沌/轻松/神秘/压抑',
          '- eventBias: { curseProbability: 0-1, merchantProbability: 0-1, combatIntensity: 0-1 }',
        ].join('\n');

        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + localStorage.getItem('openai_api_key'),
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.9,
            response_format: { type: 'json_object' },
          }),
        });
        const data = await resp.json();
        const world = JSON.parse(data.choices[0].message.content);
        return { ...world, seed, seedId: seed.toString(16), generatedAt: Date.now(), difficulty };
      } catch (_) { /* fallback */ }
    }
    return generateWorld(seed, difficulty, runProfile);
  }

  /**
   * 获取当前世界的情景描述（根据关数变化）
   */
  function getSceneDescription(world, floor, eventIndex) {
    if (!world) return '';
    const scenes = {
      '灰烬王朝': [
        '灰烬在微风中打着旋，像是死者的叹息',
        '倒塌的王座厅上，皇冠仍在，但戴它的人已成白骨',
        '地下墓穴中，你听到无数亡灵的低语——它们还记得你的名字',
      ],
      '深渊回廊': [
        '脚下的石板悬浮在虚空中，断裂处能看到下方的万丈深渊',
        '空气中弥漫着硫磺味，你听到深渊中传来低沉的鼓声',
        '一只巨大的眼球在黑暗中注视着你，它眨了眨眼——整个世界震颤了一下',
      ],
      '镜面迷宫': [
        '你面前的镜子中，你的倒影正以完全不同的方式微笑',
        '镜中的世界比现实亮了一度，像是另一个版本的真相',
        '脚下的玻璃地面下，另一个你在倒着行走',
      ],
      '黄金盛宴': [
        '街道上的金币在月光下闪光，每一枚都在低语"带上我"',
        '你看到一座完整的黄金雕像——它的表情定格在极度恐惧的一瞬',
        '一座没有门的金库，门口的铭文写着：「打开它，你就是最富有的人」',
      ],
      '永夜庭园': [
        '荧光蘑菇在黑暗中画出蜿蜒的路径，像是指向南方的星图',
        '一只由月光编织而成的鹿从你面前走过，它回头看你时，眼中闪烁着智慧的光芒',
        '庭园中央的一棵巨树上挂满了发光的茧——每个茧中都有一个沉睡的梦境',
      ],
      '铁锈纪元': [
        '生锈的机器人仍在一遍遍地重复着早已无意义的巡逻路线',
        '你在废墟中发现了一台还在运行的终端机，屏幕上只有一行字：「人类协议已终止。原因：？」',
        '机械的残骸堆积成山，一些部件仍在咔咔作响——它们不知道自己已经死了',
      ],
      '风之摇篮': [
        '风在耳边低语，告诉你下一座岛的方向',
        '云层中隐约可见一座浮空城市的轮廓，它的锚链在狂风中摇摆',
        '一只巨大的风元素从头顶掠过，它没有攻击你，只是好奇地绕着你的武器盘旋',
      ],
    };
    const pool = scenes[world.worldName] || [
      '空气似乎凝固了一瞬，有什么东西改变了',
      '你感到这个世界的规则在微妙地偏移',
      '周围的环境散发出一种难以言喻的气息',
    ];
    return pool[(floor + eventIndex) % pool.length];
  }

  function clamp(v) { return Math.max(0, Math.min(1, v)); }

  return { generateWorld, generateWorldWithAI, getSceneDescription, WORLD_TEMPLATES };
})();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = WorldGenerator;
}
