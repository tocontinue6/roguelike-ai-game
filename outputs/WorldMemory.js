
/**
 * WorldMemory.js — 世界记忆与事件连锁系统
 * ================================================
 * 轻量世界状态管理。追踪玩家行为对世界叙事的影响。
 * 
 * 核心：事件不再是孤立发生的，世界"记得"玩家。
 * ================================================
 */
const WorldMemory = (() => {
  // ── 当前运行中的 flags ──
  var _flags = {};
  // --- STEP 5: 玩家行为追踪 ---
  var _playerChoices = [];   // 所有历史选择 { riskLevel, type, hpDelta, choiceText }
  var _killedEntities = [];  // 击败的敌人名称列表
  var _eventsProcessed = 0;  // 已处理的事件计数

  // ── 有效的 flag 定义 ──
  var FLAG_DEFS = {
    cursed: {
      label: "被污染",
      icon: "☠",
      desc: "你身上残留着黑暗力量的痕迹，某些存在能嗅到你的气息。",
      effect: "诅咒事件概率 +15%，祝福事件 -10%",
    },
    blessed: {
      label: "被祝福",
      icon: "✦",
      desc: "一道微弱的光芒围绕着你，仿佛有某种意志在注视着你。",
      effect: "祝福事件概率 +15%，敌人伤害 -5%",
    },
    observedByEntity: {
      label: "被注视",
      icon: "👁",
      desc: "你总感觉有什么东西在看着你，即使周围空无一人。",
      effect: "深渊/梦境事件概率 +20%",
    },
    corrupted: {
      label: "现实污染",
      icon: "◇",
      desc: "你周围的现实开始出现微小的扭曲，你已经分不清真实与虚幻。",
      effect: "灾变事件概率 +20%，所有事件描述更不稳定",
    },
    rememberedByWorld: {
      label: "世界记得你",
      icon: "⟳",
      desc: "世界正在记录你的行为。某些存在知道你的名字。",
      effect: "事件开始出现与过往选择相关的关联叙事",
    },
    fracturedTimeline: {
      label: "时间异常",
      icon: "⏳",
      desc: "时间在你周围变得不稳定。你偶尔会看到几秒前的自己。",
      effect: '战斗中可能出现[时间回溯]效果，重置一次伤害',
    },
    entityMarked: {
      label: "高危标记",
      icon: "⚠",
      desc: "某些高位存在已经注意到了你的存在。这不是好事。",
      effect: "精英/Boss 出现概率 +25%",
    },
  };

  // ── flag 触发规则 ──
  var TRIGGERS = {
    cursed: {
      condition: function(choice, floor, eventsCount) {
        // 连续选择高风险选项 2 次
        return choice && choice.riskLevel >= 4;
      },
      probability: 0.4,
    },
    blessed: {
      condition: function(choice, floor, eventsCount) {
        // 低风险选择 + 低血量
        return choice && choice.riskLevel <= 2;
      },
      probability: 0.3,
    },
    observedByEntity: {
      condition: function(choice, floor, eventsCount) {
        return floor >= 4 && eventsCount >= 3;
      },
      probability: 0.25,
    },
    corrupted: {
      condition: function(choice, floor, eventsCount) {
        return floor >= 8;
      },
      probability: 0.3,
    },
    rememberedByWorld: {
      condition: function(choice, floor, eventsCount) {
        return eventsCount >= 6;
      },
      probability: 0.15,
    },
    fracturedTimeline: {
      condition: function(choice, floor, eventsCount) {
        return floor >= 12;
      },
      probability: 0.2,
    },
    entityMarked: {
      condition: function(choice, floor, eventsCount) {
        return floor >= 6 && eventsCount >= 8;
      },
      probability: 0.15,
    },
  };

  // ── 核心接口 ──

  function reset() {
    _flags = {};
    _playerChoices = [];
    _killedEntities = [];
    _eventsProcessed = 0;
  }

  function getFlags() {
    return { ..._flags };
  }

  function hasFlag(name) {
    return !!_flags[name];
  }

  function getActiveFlags() {
    return Object.keys(_flags).filter(function(k) { return _flags[k]; });
  }

  function getFlagInfo(name) {
    return FLAG_DEFS[name] || null;
  }

  function getAllFlagInfo() {
    return Object.keys(_flags)
      .filter(function(k) { return _flags[k]; })
      .map(function(k) { return { key: k, ...FLAG_DEFS[k] }; });
  }

  function addFlag(name) {
    if (FLAG_DEFS[name] && !_flags[name]) {
      _flags[name] = true;
      return true;
    }
    return false;
  }

  function removeFlag(name) {
    if (_flags[name]) {
      delete _flags[name];
      return true;
    }
    return false;
  }

  /**
   * 每次事件选择后，检查是否可以触发新 flag
   */
  function evaluateTriggers(choice, floor, eventsCount) {
    var triggered = [];
    for (var key in TRIGGERS) {
      if (TRIGGERS.hasOwnProperty(key) && !_flags[key]) {
        var trigger = TRIGGERS[key];
        if (trigger.condition(choice, floor, eventsCount) && Math.random() < trigger.probability) {
          _flags[key] = true;
          triggered.push(key);
        }
      }
    }
    return triggered;
  }

  /**
   * 获取 flag 对事件生成的影响
   */
  function getEventModifiers() {
    var mods = {
      curseProbability: 0,
      blessingProbability: 0,
      abyssProbability: 0,
      cataclysmProbability: 0,
      combatIntensity: 0,
      eliteChance: 0,
      narrativeContinuity: [],
      worldReaction: [],
    };

    if (_flags.cursed) {
      mods.curseProbability += 0.15;
      mods.narrativeContinuity.push("黑暗的痕迹在你身上萦绕，这个世界嗅到了它");
    }
    if (_flags.blessed) {
      mods.blessingProbability += 0.15;
      mods.narrativeContinuity.push("微弱的光芒仍然环绕着你，像是一道被遗忘的祝福");
    }
    if (_flags.observedByEntity) {
      mods.abyssProbability += 0.2;
      mods.narrativeContinuity.push("你感觉到那道目光从未离开——它在你每一次选择之后变得更有兴趣");
    }
    if (_flags.corrupted) {
      mods.cataclysmProbability += 0.2;
      mods.worldReaction.push("现实在你周围微微颤动，像是水面被投入石子的倒影");
    }
    if (_flags.rememberedByWorld) {
      mods.narrativeContinuity.push("这个世界记得你。你留下的痕迹没有随着时间消散");
    }
    if (_flags.fracturedTimeline) {
      mods.worldReaction.push("时间开始出现回响，你隐约看到另一个你在做出不同的选择");
    }
    if (_flags.entityMarked) {
      mods.eliteChance += 0.25;
      mods.combatIntensity += 0.15;
      mods.worldReaction.push("空气变得沉重。有什么东西正在注视这场战斗");
    }

    return mods;
  }

  /**
   * 根据 flags 生成世界对玩家行为的反应描述
   */
  function getWorldReactionText() {
    var mods = getEventModifiers();
    var texts = mods.worldReaction;
    var cont = mods.narrativeContinuity;
    if (texts.length > 0 && cont.length > 0) {
      var combined = cont.concat(texts);
      return combined[Math.floor(Math.random() * combined.length)];
    }
    if (cont.length > 0) return cont[Math.floor(Math.random() * cont.length)];
    if (texts.length > 0) return texts[Math.floor(Math.random() * texts.length)];
    return "";
  }

  // ── STEP 5: 新增追踪接口 ──

  /**
   * 记录玩家选择
   */
  function recordChoice(choiceData) {
    if (!choiceData) return;
    _playerChoices.push({
      riskLevel: choiceData.riskLevel || 0,
      type: choiceData.type || 'unknown',
      hpDelta: choiceData.hpDelta || 0,
      choiceText: choiceData.choiceText || '',
      floor: choiceData.floor || 0,
      timestamp: Date.now(),
    });
    _eventsProcessed++;
  }

  /**
   * 记录击败的敌人
   */
  function recordKill(entityName) {
    if (!entityName) return;
    _killedEntities.push(entityName);
  }

  /**
   * 获取玩家历史摘要
   */
  function getPlayerHistory() {
    var totalPicks = _playerChoices.length;
    var highRiskPicks = _playerChoices.filter(function(c) { return c.riskLevel >= 4; }).length;
    var lowRiskPicks = _playerChoices.filter(function(c) { return c.riskLevel <= 2; }).length;
    var netHpDelta = _playerChoices.reduce(function(sum, c) { return sum + (c.hpDelta || 0); }, 0);
    return {
      totalPicks: totalPicks,
      highRiskPicks: highRiskPicks,
      lowRiskPicks: lowRiskPicks,
      highRiskRatio: totalPicks > 0 ? highRiskPicks / totalPicks : 0,
      netHpDelta: netHpDelta,
      uniqueKills: _killedEntities.length,
      killNames: _killedEntities.slice(-5),
      eventsProcessed: _eventsProcessed,
    };
  }

  /**
   * 获取叙事上下文文本（注入事件使用）
   */
  function getNarrativeContext() {
    var activeFlags = getActiveFlags();
    var history = getPlayerHistory();
    var parts = [];

    // 根据活跃 flags 生成叙事连续性文本
    if (activeFlags.length > 0) {
      if (activeFlags.indexOf('cursed') >= 0) {
        parts.push("黑暗的痕迹在你身上萦绕不散。这个世界在你经过之处留下了印记。");
      }
      if (activeFlags.indexOf('blessed') >= 0) {
        parts.push("微弱的光环仍然笼罩着你——像是被遗忘的祝福在低语。");
      }
      if (activeFlags.indexOf('observedByEntity') >= 0) {
        parts.push("你感觉到那道目光从未离开——它在你每一次选择之后变得更有兴趣。");
      }
      if (activeFlags.indexOf('corrupted') >= 0) {
        parts.push("现实在你周围微微颤动，像水面被投入石子的倒影。世界的规则变得模糊。");
      }
      if (activeFlags.indexOf('rememberedByWorld') >= 0) {
        parts.push("这个世界记得你。你留下的痕迹没有随着时间消散。空气中弥漫着熟悉的气息。");
      }
      if (activeFlags.indexOf('fracturedTimeline') >= 0) {
        parts.push("时间开始出现回声，你隐约看到另一个你在做出不同的选择。");
      }
      if (activeFlags.indexOf('entityMarked') >= 0) {
        parts.push("空气变得沉重。有什么东西正在注视着这场战斗，它的目光如实质般压在你肩头。");
      }
    }

    // 根据玩家行为历史补充上下文
    if (history.highRiskRatio > 0.6 && history.totalPicks >= 3) {
      parts.push("你习惯赌上一切——这个世界注意到了你的贪婪，它开始为你准备更深的陷阱。");
    } else if (history.highRiskRatio < 0.2 && history.totalPicks >= 3) {
      parts.push("你每一步都小心翼翼——世界开始用更隐蔽的方式引诱你冒险。");
    }

    if (history.uniqueKills >= 5) {
      parts.push("倒在你剑下的敌人已经够多了。它们的低语在你耳畔回响，加入了这片土地的合唱。");
    }

    return parts.length > 0 ? parts : [];
  }

  // ── 导出 ──
  return {
    reset: reset,
    getFlags: getFlags,
    hasFlag: hasFlag,
    getActiveFlags: getActiveFlags,
    getFlagInfo: getFlagInfo,
    getAllFlagInfo: getAllFlagInfo,
    addFlag: addFlag,
    removeFlag: removeFlag,
    evaluateTriggers: evaluateTriggers,
    getEventModifiers: getEventModifiers,
    getWorldReactionText: getWorldReactionText,
    recordChoice: recordChoice,
    recordKill: recordKill,
    getPlayerHistory: getPlayerHistory,
    getNarrativeContext: getNarrativeContext,
    FLAG_DEFS: FLAG_DEFS,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = WorldMemory;
}
