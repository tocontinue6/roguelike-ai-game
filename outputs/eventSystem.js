/**
 * eventSystem.js — 事件系统（比赛冲奖版 · 分层叙事架构）
 * ================================================
 * 核心升级：
 * 1. buildThemeEvent → 输出统一分层叙事 JSON
 * 2. scaleEvent → 保留数值缩放逻辑
 * 3. generateBattleEvent → 叙事化战斗事件
 * 4. 所有输出适配 aiModule.js 的新 PromptBuilder 结构
 * ================================================
 */

const EventSystem = (() => {
  // ── 7 大主题池（叙事升级版）──

  const THEME_POOLS = {
    ruins: {
      name: '遗迹',
      desc: '古老的废墟中埋藏着失落的秘密',
      templates: [
        {
          title: '尘封宝箱',
          description: '倒塌的石柱间弥漫着千年的尘埃。一缕月光从穹顶裂缝漏下，照亮了墙角的宝箱——锁头上刻着古老的符文，仿佛在低语什么。',
          choices: [
            { text: '轻手轻脚打开', reward: { hp: 0, atk: 2, def: 1 }, risk: {}, flavor: '宝箱里是一把泛着微光的匕首，刃面上刻着「黄昏之吻」。入手一片冰凉，仿佛在提醒你——每一件宝物都有它的故事。' },
            { text: '用剑柄砸碎锁头', reward: { hp: 0, atk: 5, def: 0 }, risk: { hp: 10 }, flavor: '锁头碎裂的瞬间，三根毒针从夹层射中你的手臂。你忍着剧痛取出宝物——一把散发着不祥红光的短刃。' },
            { text: '检查周围再开', reward: { hp: 15, atk: 1, def: 2 }, risk: {}, flavor: '你发现宝箱底部藏着一瓶恢复药剂和一张古老的地图。' },
          ],
        },
        {
          title: '符文石阵',
          description: '七块刻满符文的巨石围成圆阵，中央的祭坛上漂浮着一颗发光核心。空气中弥漫着静电的焦灼气息。',
          choices: [
            { text: '触碰核心', reward: { hp: 0, atk: 3, def: 3, buffs: { critRate: 0.05 } }, risk: { hp: -15 }, flavor: '符文能量灌入体内，你感到力量涌动，但经络隐隐作痛。' },
            { text: '临摹符文', reward: { hp: 0, atk: 1, def: 5, buffs: { thorns: 0.1 } }, risk: {}, flavor: '你仔细记下了防御符文，皮肤上浮现出淡淡的金色纹路。' },
            { text: '摧毁祭坛', reward: { hp: 0, atk: 0, def: 0 }, risk: { hp: -25, buffs: { dodge: -0.05 } }, flavor: '祭坛爆炸的冲击波将你掀飞，身上留下了灼痕。' },
          ],
        },
      ],
    },
    merchant: {
      name: '商人',
      desc: '偶遇游走于世界缝隙间的神秘商贩',
      templates: [
        {
          title: '面具商人',
          description: '一个戴着陶瓷面具的瘦高人影蹲坐在路边，面前摆着五个形态各异的面具。',
          choices: [
            { text: '购买勇者面具', reward: { hp: 0, atk: 4, def: 0 }, risk: { hp: -10 }, flavor: '面具戴上瞬间，你感到战意沸腾，但体力被抽取了一部分作为代价。' },
            { text: '购买守护面具', reward: { hp: 0, atk: 0, def: 4 }, risk: {}, flavor: '面具很沉，但给了你一种坚不可摧的安全感。' },
            { text: '全部买下', reward: { hp: 20, atk: 6, def: 6 }, risk: { hp: -30, buffs: { dodge: -0.1 } }, flavor: '商人发出咯咯笑声，你付出了大量生命力，背上了沉重的负担。' },
          ],
        },
        {
          title: '瓶中灵魂',
          description: '一个漂浮在半空中的玻璃瓶，里面囚禁着一团闪烁的蓝色灵魂火焰。',
          choices: [
            { text: '释放灵魂', reward: { hp: 0, atk: 0, def: 0, buffs: { lifesteal: 0.1 } }, risk: {}, flavor: '灵魂火焰钻入你的胸腔，你获得了汲取生命力的能力。' },
            { text: '封印它', reward: { hp: 0, atk: 0, def: 0, buffs: { thorns: 0.15 } }, risk: {}, flavor: '你将瓶子封入背包，灵魂的低语成了你的守护屏障。' },
            { text: '打碎瓶子', reward: { hp: 0, atk: 8, def: 0 }, risk: { hp: -20 }, flavor: '碎片划伤了你的手，但一个古老的武器印记烙在了你的掌心。' },
          ],
        },
      ],
    },
    curse: {
      name: '诅咒',
      desc: '黑暗力量在暗处窥视着你的一举一动',
      templates: [
        {
          title: '血池倒影',
          description: '一汪暗红色的血池倒映出的不是你，而是另一个你——它在对你微笑。',
          choices: [
            { text: '伸手触碰倒影', reward: { hp: 0, atk: 5, def: 0, buffs: { critRate: 0.1 } }, risk: { hp: -20, buffs: { lifesteal: -0.05 } }, flavor: '倒影抓住你的手腕，你感到一股阴冷的力量涌入体内。你的影子开始有了自己的意识。' },
            { text: '用剑搅动血池', reward: { hp: 0, atk: 2, def: 2 }, risk: { hp: -5 }, flavor: '血池沸腾后归于平静，池底露出一把被腐蚀的武器残骸——上面还残留着可用的力量。' },
            { text: '迅速离开', reward: { hp: 0, atk: 0, def: 0 }, risk: {}, flavor: '你转身离开，但脊背发凉——你始终觉得有什么东西跟在你身后。' },
          ],
        },
      ],
    },
    blessing: {
      name: '祝福',
      desc: '微弱的光芒在黑暗中为你指引方向',
      templates: [
        {
          title: '光之遗物',
          description: '一柄插在石缝中的长剑散发着柔和的白色光芒。剑身上的铭文在微光中缓缓流动。',
          choices: [
            { text: '拔起长剑', reward: { hp: 0, atk: 6, def: 2, buffs: { lifesteal: 0.05 } }, risk: {}, flavor: '长剑发出低鸣，光芒沿着你的手臂蔓延。你感到一股古老的力量认可了你。' },
            { text: '单膝跪地触碰剑身', reward: { hp: 25, atk: 0, def: 4 }, risk: {}, flavor: '温暖的光芒包裹了你，治愈了你的伤口，并在你的皮肤上留下了守护的印记。' },
            { text: '用布包裹后带走', reward: { hp: 0, atk: 3, def: 3 }, risk: {}, flavor: '你将长剑包好背在背上。它不再发光，但你感受到它在轻轻震动。' },
          ],
        },
      ],
    },
    calamity: {
      name: '灾变',
      desc: '世界正在撕裂，你站在裂口的边缘',
      templates: [
        {
          title: '大地裂缝',
          description: '地面突然裂开，岩浆在裂缝中翻涌。对面的岩壁上镶嵌着一些发光的矿石。裂缝还在扩大。',
          choices: [
            { text: '冒险跳过去采集', reward: { hp: 0, atk: 4, def: 4 }, risk: { hp: -20 }, flavor: '你成功跳到对面，采集到了高能量矿石。但脚底被烫伤，裂缝边缘再次崩塌。' },
            { text: '寻找其他路径', reward: { hp: 10, atk: 1, def: 1 }, risk: {}, flavor: '你绕了一段路，在附近找到了一些可用的材料和一处安全休息地。' },
            { text: '向裂缝中投掷武器试探', reward: { hp: 0, atk: 0, def: 0 }, risk: { hp: -10, atk: -2 }, flavor: '武器落入岩浆瞬间融化。裂缝深处传来一声低沉的咆哮。' },
          ],
        },
      ],
    },
    dream: {
      name: '梦境',
      desc: '现实与梦境的界限在这里变得模糊',
      templates: [
        {
          title: '记忆回廊',
          description: '你突然发现自己站在一条无限延伸的走廊中。两侧的墙壁上挂满了画——每一幅都是你曾经的记忆。',
          choices: [
            { text: '仔细观看每一幅画', reward: { hp: 0, atk: 2, def: 2, buffs: { critRate: 0.08 } }, risk: { hp: -5 }, flavor: '你在画中看到了被你遗忘的战斗技巧。但代价是——有些记忆太痛苦了。' },
            { text: '撕下最近的画', reward: { hp: 0, atk: 4, def: 0 }, risk: {}, flavor: '画布背后是一个空洞，里面有一把和你记忆中的佩剑一模一样的武器。' },
            { text: '闭眼向前奔跑', reward: { hp: 10, atk: 0, def: 0 }, risk: { hp: -10 }, flavor: '你冲出了梦境，但醒来时发现自己正在战斗——是梦还是预知？' },
          ],
        },
      ],
    },
    abyss: {
      name: '深渊',
      desc: '世界最深处的低语正在渗透你的意识',
      templates: [
        {
          title: '低语之井',
          description: '一口深不见底的古井。井壁上长满了发光的苔藓，井口边缘刻着一圈圈螺旋上升的文字。低语从井底传来。',
          choices: [
            { text: '俯身倾听低语', reward: { hp: 0, atk: 5, def: 0, buffs: { critRate: 0.12 } }, risk: { hp: -15, buffs: { dodge: -0.05 } }, flavor: '你听到了世界底层的真相——力量涌入意识，但你的认知被不可逆地扭曲了。' },
            { text: '向井中投掷火把', reward: { hp: 0, atk: 0, def: 0 }, risk: { hp: -10 }, flavor: '火把下落了很久才熄灭。在最后的光亮中，你看到井底有无数眼睛在看你。' },
            { text: '封印井口', reward: { hp: 0, atk: 0, def: 0 }, risk: { hp: -5 }, flavor: '你用周围的石块封住了井口。低语没有消失——它只是变轻了。' },
          ],
        },
      ],
    },
  };

  // ── 战斗事件模板 ──
  const BATTLE_TEMPLATES = [
    { title: '暗影伏击', description: '黑暗中突然窜出数道身影！它们一直在等待你进入包围圈。' },
    { title: '遗迹守卫', description: '古老的石像从沉睡中苏醒。它的眼睛闪烁着幽蓝的光芒，锁定了你。' },
    { title: '野生兽群', description: '一群被腐化气息吸引而来的野兽拦住了去路。它们的眼中没有恐惧。' },
    { title: '深渊潜伏者', description: '地面裂开，一个全身覆盖着粘液和触手的生物缓慢爬出。' },
    { title: '亡灵军团', description: '破碎的铠甲和腐朽的武器从地面升起，亡灵士兵列队向你走来。' },
  ];

  // ── 环境氛围生成（随关卡递进变暗）──
  function getWorldFlavor(floor) {
    if (floor <= 3) return '四周弥漫着淡淡的雾气，空气中带着泥土和青草的气息。远处的火光摇曳不定。';
    if (floor <= 5) return '建筑残骸的阴影在暮色中拉长。空气中混合着金属与鲜血的气味，有什么东西在暗中注视着你。';
    if (floor <= 7) return '墙壁上的苔藓变成了暗紫色，空气中飘浮着细小的黑色颗粒。你的脚步回声变得奇怪——像是有两个人在走路。';
    if (floor <= 10) return '现实开始扭曲。远处的墙壁在你眨眼时会改变位置。光线不再来自任何方向，而是从物体内部发出。';
    return '世界已经不是你所认知的样子。重力时而倾斜，文字开始失去意义，你怀疑自己是否还在原来的维度。';
  }

  // ── buildThemeEvent（升级版：输出分层叙事结构）──
  function buildThemeEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {
    // 选择主题
    var themes = Object.keys(THEME_POOLS);
    var theme = themes[Math.floor(Math.random() * themes.length)];
    var pool = THEME_POOLS[theme];
    var template = pool.templates[Math.floor(Math.random() * pool.templates.length)];

    var worldFlavor = getWorldFlavor(floor);

    // 构建升级版叙事 JSON
    var event = {
      worldFlavor: worldFlavor,
      title: template.title,
      intro: template.description,
      hook: '你隐约感到这个选择会不可逆地改变当前的处境……',
      choices: template.choices.map(function(c) {
        return {
          text: c.text,
          preview: '你紧握武器，衡量着每一个选择的代价……',
          rewardNarration: c.flavor || '一股力量涌入你的体内。',
          riskNarration: '你感到一阵刺痛——代价比你预想的更沉重。',
          reward: { ...c.reward },
          risk: { ...c.risk },
        };
      }),
      outcomeStyle: theme === 'curse' ? '诅咒残留' : theme === 'blessing' ? '祝福闪现' : '代价延迟',
      theme: pool.name,
      eventImpactFlags: [theme === 'curse' ? 'cursed' : theme === 'blessing' ? 'blessed' : 'observedByEntity'],
    };

    // 应用数值缩放
    return scaleEvent(event, difficulty, floor, dynamicAdj);
  }

  // ── 数值缩放（保持原有逻辑）──
  function scaleEvent(event, difficulty, floor, dynamicAdj) {
    const diffScale = {
      easy:    { reward: 0.7, risk: 0.5, positiveChoices: 0.45 },
      normal:  { reward: 1.0, risk: 1.0, positiveChoices: 0.35 },
      hard:    { reward: 1.4, risk: 1.4, positiveChoices: 0.25 },
      highRisk:{ reward: 1.8, risk: 1.8, positiveChoices: 0.30 },
    };
    const scale = diffScale[difficulty] || diffScale.normal;
    const floorGrowth = 1 + (floor - 1) * 0.08;
    const totalMult = scale.reward * floorGrowth;
    var _dynMult = (dynamicAdj && dynamicAdj.enemyScaling) ? dynamicAdj.enemyScaling.hpMultiplier : 1.0;
    var _dynReward = (dynamicAdj && dynamicAdj.rewardScaling) ? dynamicAdj.rewardScaling.rewardMultiplier : 1.0;
    const hpVariation = function() { return 0.8 + Math.random() * 0.4; };

    return {
      ...event,
      choices: event.choices.map(function(c) {
        var rawRewardHp = typeof c.reward.hp === 'number' ? c.reward.hp : 0;
        var rawRiskHp = typeof c.risk.hp === 'number' ? c.risk.hp : 0;
        return {
          text: c.text,
          preview: c.preview || '你隐约感到这个选择会带来不可预知的后果…',
          rewardNarration: c.rewardNarration || '一股力量涌入你的体内。',
          riskNarration: c.riskNarration || '代价比你预想的更沉重。',
          reward: {
            hp: rawRewardHp > 0 ? Math.round(rawRewardHp * totalMult * _dynReward * hpVariation()) : 0,
            maxHp: (c.reward.maxHp || 0) > 0 ? Math.round((c.reward.maxHp || 0) * totalMult) : 0,
            atk: (c.reward.atk || 0) > 0 ? Math.round((c.reward.atk || 0) * totalMult) : 0,
            def: (c.reward.def || 0) > 0 ? Math.round((c.reward.def || 0) * totalMult) : 0,
            buffs: c.reward.buffs ? { ...c.reward.buffs } : undefined,
          },
          risk: {
            hp: rawRiskHp > 0 ? Math.round(rawRiskHp * scale.risk * floorGrowth * _dynMult * hpVariation()) : 0,
            atk: (c.risk.atk || 0) > 0 ? Math.round((c.risk.atk || 0) * scale.risk * floorGrowth) : 0,
            def: (c.risk.def || 0) > 0 ? Math.round((c.risk.def || 0) * scale.risk * floorGrowth) : 0,
            buffs: c.risk.buffs ? { ...c.risk.buffs } : undefined,
          },
        };
      }),
    };
  }

  // ── 战斗事件生成（升级版：叙事化）──
  function generateBattleEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {
    var template = BATTLE_TEMPLATES[Math.floor(Math.random() * BATTLE_TEMPLATES.length)];
    var worldFlavor = getWorldFlavor(floor);
    var scale = { easy: 0.7, normal: 1.0, hard: 1.4, highRisk: 1.8 }[difficulty] || 1.0;

    var enemyHp = Math.round((50 + floor * 20) * scale);
    var enemyAtk = Math.round((8 + floor * 3) * scale);
    var enemyDef = Math.round((3 + floor * 1.5) * scale);

    var event = {
      worldFlavor: worldFlavor,
      title: '⚔ ' + template.title,
      intro: template.description,
      hook: '你握紧了武器——没有退路了。',
      choices: [
        {
          text: '迎战——握紧武器冲向敌人',
          preview: '你的心跳加速，肾上腺素涌遍全身……',
          rewardNarration: '你击退了敌人，从它的残骸中搜刮到了一些有用的物资。',
          riskNarration: '敌人的反击比你预想中更猛烈——受伤了。',
          reward: { hp: 0, atk: 0, def: 0 },
          risk: { hp: 0 },
        },
      ],
      outcomeStyle: '战斗创伤',
      theme: '战斗',
      eventImpactFlags: [],
      _battleData: {
        enemy: { name: generateEnemyName(floor), hp: enemyHp, atk: enemyAtk, def: enemyDef },
      },
    };

        // STEP 5：注入世界记忆叙事连续性到战斗事件
    if (worldMemoryCtx && worldMemoryCtx.narrativeContext && worldMemoryCtx.narrativeContext.length > 0) {
      var contText = worldMemoryCtx.narrativeContext[Math.floor(Math.random() * worldMemoryCtx.narrativeContext.length)];
      if (contText && event.intro) {
        event.intro = contText + '\n\n' + event.intro;
      }
    }

    return event;
  }

  // ── 敌人生成 ──
  function generateEnemyName(floor) {
    var namePool = ['暗影刺客', '食尸鬼', '疯狂法师', '石像守卫', '毒蝎', '蝙蝠群', '史莱姆', '野狼',
                     '精英卫士', '堕落骑士', '血祭祭司'];
    if (floor > 5) namePool = namePool.concat(['深渊潜伏者', '混沌兽', '虚空法师', '龙骨傀儡']);
    if (floor > 8) namePool = namePool.concat(['堕落龙裔', '死灵君主', '深渊守卫']);
    return namePool[Math.floor(Math.random() * namePool.length)];
  }

  // ── 统一事件生成入口（供 GameDirector 调用）──
  function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {
    var isBattle = Math.random() < 0.35;  // 35% 战斗概率
    if (isBattle) {
      return generateBattleEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);
    }
    return buildThemeEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);
  }

  // ── 公共接口 ──
  return {
    generateEvent: generateEvent,
    buildThemeEvent: buildThemeEvent,
    scaleEvent: scaleEvent,
    generateBattleEvent: generateBattleEvent,
    getWorldFlavor: getWorldFlavor,
    THEME_POOLS: THEME_POOLS,
    BATTLE_TEMPLATES: BATTLE_TEMPLATES,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = EventSystem;
}