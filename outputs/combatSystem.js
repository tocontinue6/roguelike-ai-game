/**
 * combatSystem.js — 战斗叙事系统（击中感核心）
 * ================================================
 * 每回合生成有画面感的战斗描述。
 * 每条日志 = 动作 + 冲击 + 反应 + 数值结果
 * ================================================
 */
const CombatSystem = (() => {
  // ── 玩家攻击动作（部位+动作+武器效果）──
  var PLAYER_ATK = [
    { move: "旋身斩向", target: "敌人的脖颈", effect: "刀刃撕裂空气，发出尖锐的破风声" },
    { move: "沉肩突刺", target: "敌人的胸口", effect: "力量从足底贯穿剑尖，黑暗能量在刃口聚集后爆发" },
    { move: "跃起下劈", target: "敌人的头顶", effect: "剑刃带着全身重量砸落，冲击波贯穿敌人身体" },
    { move: "横扫千军", target: "敌人的腰间", effect: "破风声尖锐刺耳，剑锋划过一道银色弧线" },
    { move: "虚步撩斩", target: "敌人的下巴", effect: "剑锋从下往上划出一道银色轨迹" },
    { move: "回旋斩击", target: "敌人的背后", effect: "身体旋转带出离心力，黑暗能量反噬般炸裂" },
    { move: "顺势斜劈", target: "敌人的肩胛", effect: "刀锋切入的角度刁钻狠辣，鳞甲崩裂出刺耳声响" },
    { move: "蓄力一击", target: "敌人的腹部", effect: "剑身在蓄力中发出低鸣，能量在手中聚集后轰然释放" },
  ];

  var CRIT_DESC = [
    "千钧一发之际，你捕捉到了致命破绽！",
    "你的剑刃精准地刺入了脆弱之处！",
    "这一击，仿佛连时间都为之凝固！",
    "你全身的力量在这一刻完美释放！",
    "武器发出低沉的嗡鸣，你知晓——这一击将决定胜负。",
  ];

  // ── 击中反馈（视觉+听觉+触觉）
  var HIT_FEEDBACK = [
    "剑刃与鳞甲碰撞，迸发出暗红色的火花。",
    "刀锋切开皮肉，发出一声沉闷的撕裂声。",
    "冲击力让空气震荡，激起一圈灰尘。",
    "命中瞬间，你能感到反震力沿着剑柄传到手腕。",
    "伤口处涌出的血液在空中划出一道弧线。",
    "金属切入骨头的感觉让你手臂一麻。",
    "血雾在空气中扩散，弥漫着铁锈的气息。",
    "武器命中时发出低沉的嗡鸣，余音回荡。",
  ];

  var CRIT_HIT = [
    "剑刃深深没入敌人身体，黑色的血液喷涌而出！",
    "这一击贯穿了防御，冲击波在敌人背后炸开！",
    "敌人的护甲在你的剑下如同纸片般碎裂！",
    "你听到敌人的骨骼发出碎裂的声响！",
    "黑暗能量从伤口处爆裂，吞噬着周围的光线！",
  ];

  // ── 敌人受伤反应
  var ENEMY_REACT = [
    "敌人踉跄着后退了两步，发出痛苦的咆哮。",
    "它的身体剧烈晃动，显然受到了重创。",
    "敌人咬紧牙关，眼中闪过一丝恐惧。",
    "被击中的部位冒出黑烟，敌人露出了破绽。",
    "敌人发出尖锐的嘶吼，攻势明显减弱。",
    "暗色血液从伤口滴落，在地面留下焦灼的痕迹。",
  ];

  var ENEMY_CRIT_REACT = [
    "敌人跪倒在地上，发出绝望的哀嚎！",
    "它疯狂地后退，试图拉开距离。",
    "敌人的眼神涣散了一瞬，斗志在动摇。",
    "护甲崩裂出放射状的裂痕，敌人踉跄倒地。",
  ];

  // ── 敌人攻击动作
  var ENEMY_ATK = [
    { move: "敌人挥舞利爪", target: "你的胸口", effect: "腥风扑面而来，利爪在月光下闪着寒光" },
    { move: "敌人张口咬来", target: "你的手臂", effect: "利齿在月光下闪着寒光，带着腐烂的气息" },
    { move: "敌人甩动尾巴", target: "你的腿部", effect: "破空声尖锐刺耳，力道沉重如山" },
    { move: "敌人全身撞来", target: "你的身体", effect: "巨大的阴影笼罩了你，冲击波扑面而至" },
    { move: "敌人从侧面突袭", target: "你的肋部", effect: "动作快如鬼魅，避无可避" },
    { move: "敌人高举武器", target: "你的头顶", effect: "带着万钧之力砸下，空气被劈成两半" },
    { move: "敌人释放黑暗能量", target: "你的全身", effect: "紫黑色的能量在空气中扭曲蔓延" },
  ];

  var PLAYER_HIT = [
    "利刃撕开了你的皮肤，鲜血染红了衣衫。",
    "巨大的冲击让你后退了好几步才稳住身形。",
    "你咬紧牙关撑住了这一击，但疼痛直入骨髓。",
    "护甲上留下了深深的裂痕，冲击波震得你内脏翻涌。",
    "你感到一阵眩晕，视野边缘开始模糊。",
    "身体被震退，脚下犁出两道长长的痕迹。",
  ];

  // ── 吸血 / 反伤 表现
  var LIFESTEAL_DESC = [
    "伤口中涌出的生命之力化作红光流入你体内，你感到一阵暖意。",
    "敌人的血液被你的剑刃吸收，转化为温热的能力。",
    "你贪婪地汲取着对方的生命，伤口以肉眼可见的速度愈合。",
    "暗红色的生命能量缠绕着剑身涌入你的掌心，伤势开始逆转。",
  ];

  var THORNS_DESC = [
    "你的护甲爆发出荆棘般的反噬之力，刺穿了敌人的攻击。",
    "反伤之力震退了敌人，它的爪子上留下了灼烧的痕迹。",
    "敌人攻击你的瞬间，被一层无形的尖刺屏障反弹。",
    "黑色的尖刺从护甲表面刺出，贯穿了敌人的攻势！",
  ];

  // ── 战斗结束描述
  var VICTORY_DESC = [
    "敌人轰然倒地，扬起一片尘埃。你收剑入鞘，战斗结束了。",
    "随着最后一击，敌人的身体化为碎片消散在风中。",
    "敌人发出最后一声哀嚎，然后彻底安静了。你赢了。",
  ];

  var DEFEAT_DESC = [
    "你双腿一软，跪倒在地。视野逐渐被黑暗吞噬……",
    "你倒下了。耳边传来敌人胜利的咆哮，声音越来越远。",
    "意识在消散。你最后的念头是——还不够强。",
  ];

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // ── AI战斗叙事（比赛要求：根据技能/敌人类别/回合数动态生成战斗描述）──
  var _aiCombatTheme = null;

  function getMockCombatTheme(enemyName, enemyType) {
    var type = enemyType || 'normal';
    var themes = {
      normal: { combatTheme: "战场上风声呼啸，你与" + enemyName + "死命相拼", actionStyle: "每一击都决绝不容情", enemyManner: enemyName + "发出沉重的吼叫，势不可挡", victoryFlavor: enemyName + "的身躯在最后一击中化为烦烬" },
      elite: { combatTheme: "满满杀气袭来，" + enemyName + "绝非寻常之徒", actionStyle: "你必须全力以赴，每一击都关乎生死", enemyManner: enemyName + "如风暴般攻势不断，丝毫不留情", victoryFlavor: "你击败了精英级的" + enemyName + "，周围的压迫感为之一松" },
      boss: { combatTheme: "大地在颤抖，" + enemyName + "的压迫感几乎让你窒息", actionStyle: "你将全部力量凝聚在剑刃上，这是最后一搏", enemyManner: enemyName + "发出震耳欲聋的吼嘶，黑暗能量爆发", victoryFlavor: enemyName + "发出最后的哀鸿，轰然倒地。世界安静了。" },
    };
    return themes[type] || themes.normal;
  }

  async function generateCombatNarrative(playerSkills, enemyName, enemyType, floor) {
    if (typeof AIModule !== 'undefined' && !AIModule.useMock()) {
      try {
        var sp = "你是Roguelike游戏战斗叙事生成器，根据玩家技能、敌人类型和关卡生成战斗主题描述。返回严格JSON。";
        var up = "玩家技能：" + (Array.isArray(playerSkills) ? playerSkills.join(", ") : (playerSkills || "无")) + "\n敌人：" + enemyName + "\n类型：" + (enemyType || "普通") + "\n关卡：第" + (floor || 1) + "层\n\n返回JSON：{\"combatTheme\":\"战斗主题（1句话）\",\"actionStyle\":\"攻击风格（1句话）\",\"enemyManner\":\"敌人姿态（1句话）\",\"victoryFlavor\":\"胜利描述（1句话）\"}";
        var msgs = [{role:"system",content:sp},{role:"user",content:up}];
        if (AIModule.recordPromptLog) AIModule.recordPromptLog("combatNarrative", msgs, null, floor || 1, false);
        const resp = await fetch("https://api.openai.com/v1/chat/completions", {
          method:"POST", headers:{"Content-Type":"application/json","Authorization":"Bearer "+localStorage.getItem("openai_api_key")},
          body:JSON.stringify({model:"gpt-4o-mini",messages:msgs,temperature:0.85,response_format:{type:"json_object"}})
        });
        var parsed = JSON.parse((await resp.json()).choices[0].message.content);
        _aiCombatTheme = parsed;
        return parsed;
      } catch(e) {
        console.warn("[CombatSystem] AI narrative failed:", e.message);
        _aiCombatTheme = getMockCombatTheme(enemyName, enemyType);
        return _aiCombatTheme;
      }
    } else {
      _aiCombatTheme = getMockCombatTheme(enemyName, enemyType);
      return _aiCombatTheme;
    }
  }

  function resetAiTheme() { _aiCombatTheme = null; }

  function calcPlayerDmg(atk, enemyDef) {
    var base = atk - enemyDef * 0.3;
    var variance = Math.floor(Math.random() * 6) - 2;
    return Math.max(1, Math.round(base + variance));
  }

  function calcEnemyDmg(enemyAtk, playerDef) {
    var base = enemyAtk - playerDef * 0.4;
    var variance = Math.floor(Math.random() * 4) - 1;
    return Math.max(1, Math.round(base + variance));
  }

  // ── 增强版：每回合输出 = 动作描述（1-2句）+ 数值结果（1行）──
  function buildPlayerRound(enemyName, damage, isCrit, lsHeal, thDmg, roundNum) {
    var lines = [];
    var atkData = pick(PLAYER_ATK);
    
    // AI战斗主题开场（第1回合）
    if (_aiCombatTheme && roundNum === 1) {
      lines.push("✦ " + _aiCombatTheme.combatTheme + "。");
      lines.push("✦ " + _aiCombatTheme.actionStyle + "。");
    }
    // 随机注入AI风格（30%概率）
    if (_aiCombatTheme && Math.random() < 0.3 && roundNum > 1) {
      lines.push("✦ " + _aiCombatTheme.actionStyle + "。");
    }
    
    // 动作描述（1-2句）
    lines.push(atkData.move + " " + atkData.target + "。");
    lines.push(atkData.effect + "。");

    // 击中反馈
    if (isCrit) {
      lines.push(pick(CRIT_DESC));
      lines.push(pick(CRIT_HIT));
      lines.push(pick(ENEMY_CRIT_REACT));
    } else {
      lines.push(pick(HIT_FEEDBACK));
      lines.push(pick(ENEMY_REACT));
    }

    // 数值结果
    lines.push("→ 造成 " + damage + " 点伤害");

    // 吸血/反伤描述
    if (lsHeal > 0) {
      lines.push(pick(LIFESTEAL_DESC) + " 恢复 " + lsHeal + " HP");
    }
    if (thDmg > 0) {
      lines.push(pick(THORNS_DESC) + " 反伤 " + thDmg + " HP");
    }

    return lines;
  }

  function buildEnemyRound(enemyName, damage, roundNum) {
    var lines = [];
    var atkData = pick(ENEMY_ATK);
    
    // AI敌人姿态描述（第1回合）
    if (_aiCombatTheme && roundNum === 1) {
      lines.push("✦ " + _aiCombatTheme.enemyManner + "。");
    }
    
    // 动作描述（1-2句）
    lines.push(atkData.move + " " + atkData.target + "。");
    lines.push(atkData.effect + "。");
    
    // 受击反馈
    if (Math.random() < 0.15) {
      lines.push("你侧身闪避，但攻击的范围太大了。");
    }
    lines.push(pick(PLAYER_HIT));
    
    // 数值结果
    lines.push("→ 受到 " + damage + " 点伤害");
    return lines;
  }

  function simulateCombat(player, enemy, options) {
    // 轻量化：5~8 回合，随机决定
    var maxRounds = (options && options.maxRounds) 
      ? options.maxRounds 
      : (5 + Math.floor(Math.random() * 4));
    var enemyName = enemy.name || "敌人";

    var s = {
      playerHp: player.hp, playerAtk: player.atk, playerDef: player.def,
      critRate: player.critRate || 0, lifesteal: player.lifesteal || 0, thorns: player.thorns || 0,
      enemyHp: enemy.hp, enemyAtk: enemy.atk, enemyDef: enemy.def,
    };

    var log = [], rounds = 0, pDmgTot = 0, eDmgTot = 0, crits = 0, lsTot = 0, thTot = 0, victory = false;

    for (var i = 1; i <= maxRounds; i++) {
      rounds = i;

      // --- Player turn ---
      var isCrit = Math.random() < s.critRate;
      var raw = calcPlayerDmg(s.playerAtk, s.enemyDef);
      var pDmg = isCrit ? raw * 2 : raw;
      var pActual = Math.min(pDmg, s.enemyHp);
      s.enemyHp -= pActual; pDmgTot += pActual; if (isCrit) crits++;

      var lsHeal = 0;
      if (s.lifesteal > 0 && pActual > 0) {
        lsHeal = Math.round(pActual * s.lifesteal);
        lsHeal = Math.min(lsHeal, 99999);
        s.playerHp += lsHeal; lsTot += lsHeal;
      }

      var thDmg = 0;
      if (s.thorns > 0 && pActual > 0) {
        thDmg = Math.round(pActual * s.thorns);
        s.enemyHp -= thDmg; thTot += thDmg;
      }

      var roundLines = buildPlayerRound(enemyName, pActual, isCrit, lsHeal, thDmg, i);

      if (s.enemyHp <= 0) {
        victory = true;
        if (_aiCombatTheme && _aiCombatTheme.victoryFlavor) {
          roundLines.push('✦ ' + _aiCombatTheme.victoryFlavor + ' ✦');
        } else {
          roundLines.push(pick(VICTORY_DESC));
        }
        roundLines.forEach(function(l) { log.push(l); });
        break;
      }

      // --- Enemy turn ---
      var eDmg = calcEnemyDmg(s.enemyAtk, s.playerDef);
      var eActual = Math.min(eDmg, s.playerHp);
      s.playerHp -= eActual; eDmgTot += eActual;

      var maxHp = player.maxHp || player.hp;
      s.playerHp = Math.min(s.playerHp, maxHp);

      if (s.playerHp <= 0) {
        victory = false;
        var enemyLines = buildEnemyRound(enemyName, eActual, i);
        roundLines = roundLines.concat(enemyLines);
        roundLines.push(pick(DEFEAT_DESC));
        roundLines.push("敌人残余 " + Math.max(0, Math.round(s.enemyHp)) + " HP");
        roundLines.forEach(function(l) { log.push(l); });
        break;
      }

      var enemyLines = buildEnemyRound(enemyName, eActual, i);
      roundLines = roundLines.concat(enemyLines);
      roundLines.forEach(function(l) { log.push(l); });
    }

    if (!victory && s.playerHp > 0) {
      log.push("恶战持续了" + maxRounds + "回合，双方都无力再战，以平局告终。");
    }

    return {
      victory: victory, log: log,
      finalHp: Math.max(0, Math.round(s.playerHp)), rounds: rounds,
      playerTotalDmg: pDmgTot, enemyTotalDmg: eDmgTot,
      critsLanded: crits, lifestealTotal: lsTot, thornsTotal: thTot,
    };
  }

  function getSummary(r) {
    if (!r) return "战斗未发生";
    return r.victory
      ? "胜利：" + r.rounds + "回合，剩余HP " + r.finalHp + "，暴击" + r.critsLanded + "次，吸血" + r.lifestealTotal + "，反伤" + r.thornsTotal
      : "失败……" + r.rounds + "回合后HP归零";
  }

  return { simulateCombat: simulateCombat, generateCombatNarrative: generateCombatNarrative, resetAiTheme: resetAiTheme, getSummary: getSummary, calcPlayerDmg: calcPlayerDmg, calcEnemyDmg: calcEnemyDmg };
})();

if (typeof module !== "undefined" && module.exports) { module.exports = CombatSystem; }

