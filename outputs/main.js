const CONFIG = {
  MAX_EVENTS_PER_FLOOR: 5,
  MAX_BATTLE_ROUNDS: 20,
  INITIAL_SKILLS: [
    { name: "烈焰斩", desc: "🔥 烈焰斩 — 攻击附带灼烧，每回合造成 15% ATK 伤害" },
    { name: "寒冰甲", desc: "❄️ 寒冰甲 — 提升 DEF 30%，受攻击时有概率冻结敌人" },
    { name: "雷影步", desc: "⚡ 雷影步 — 20% 概率闪避攻击，下次攻击必暴击" },
  ],
  REWARD_SKILL_POOL: [
    { name: "吸血之刃", desc: "🩸 吸血之刃 — 攻击恢复 25% 伤害量的生命", buff: { lifesteal: 0.1 } },
    { name: "暴击强化", desc: "🎯 暴击强化 — 暴击率提升 15%", buff: { critRate: 0.15 } },
    { name: "荆棘之盾", desc: "🌵 荆棘之盾 — 反弹 25% 受到的伤害", buff: { thorns: 0.15 } },
    { name: "生命祝福", desc: "💚 生命祝福 — HP上限 +30", reward: { maxHp: 30 } },
    { name: "力量祝福", desc: "💪 力量祝福 — ATK +5", reward: { atk: 5 } },
    { name: "守护祝福", desc: "🛡️ 守护祝福 — DEF +4", reward: { def: 4 } },
    { name: "狂战士之血", desc: "🔥 狂战士之血 — ATK +3, 暴击率 +8%", reward: { atk: 3 }, buff: { critRate: 0.08 } },
    { name: "冰霜之心", desc: "❄️ 冰霜之心 — DEF +2, 冰冻几率 +10%", reward: { def: 2 }, buff: { freeze: 0.1 } },
    { name: "影舞者步伐", desc: "🌪️ 影舞者步伐 — 闪避率 +12%", buff: { dodge: 0.12 } },
  ],
};

// ── 游戏主流程 ──

async function startGame(difficulty) {
  GameDirector.initGame(difficulty);
  var gs = GameDirector.getGameState();
  var world = GameDirector.getWorld();

  // 设置 GameState 引用到 UIBinding
  UIBinding.setGameState(gs);

  UIBinding.clearLog();
  UIBinding.renderPlayer();

  // Apply world state (corruption / flavor)
  var worldState = GameDirector.getDegradationState();
  if (worldState) {
    UIBinding.setWorldState(worldState);
  }

  // 难度日志
  UIBinding.addLog("🛡️ 难度: " + diffLabel(difficulty));

  // 世界简报（3秒）
    // ── 开场 30 秒震撼流程 ──
  // 展示世界生成过程 → AI 世界名称 → 世界背景 → 世界状态 → 技能选择

  // Step 1: 世界种子生成（快速闪烁展示）
  UIBinding.renderEvent({
    type: "adventure",
    theme: "种子生成",
    title: "⚙ 生成世界种子中...",
    description: "",
    choices: null,
  });
  await UIBinding.typewriter("introText", "正在唤醒世界的底层规则...\n根据时间、难度和你的过往构建叙事坐标。", 20);
  await delay(600);
  UIBinding.addLog("🌱 世界种子: " + world.seedId);
  await delay(400);

  // Step 2: AI 世界名称（打字机逐字出现）
  await UIBinding.typewriter("introText", "", 1); // 清空
  UIBinding.renderEvent({
    type: "adventure",
    theme: "世界形成",
    title: "🏛 世界命名中...",
    description: "",
    choices: null,
  });
  await UIBinding.typewriter("introText", "《 " + world.worldName + " 》", 60);
  await delay(800);
  UIBinding.addLog("📛 世界名称: 《" + world.worldName + "》");
  await delay(400);

  // Step 3: 世界状态（腐蚀度可视化 + tagline）
  var worldState = GameDirector.getDegradationState();
  if (worldState) {
    UIBinding.setWorldState(worldState);
  }
  // 展示稳定度和腐化等级
  var stabilityPct = Math.round((1 - (worldState ? worldState.corruptionLevel / 4 : 0)) * 100);
  var corruptionIcon = ["⬜", "🟨", "🟧", "🟥", "⬛"][worldState ? worldState.corruptionLevel : 0];
  var stateText = "稳定度 " + stabilityPct + "%  " + corruptionIcon + " 腐化等级 " + (worldState ? worldState.corruptionLevel : 0);
  UIBinding.renderEvent({
    type: "adventure",
    theme: "世界状态",
    title: "🔮 " + world.worldName + " · " + world.seedId,
    description: stateText + "\n\n" + world.worldBackstory.substring(0, 100) + "…\n\n📏 " + world.worldLaw,
    choices: null,
  });
  UIBinding.disableChoices();
  await delay(600);
  await UIBinding.typewriter("introText", stateText + "\n\n世界档案载入完成。", 30);
  UIBinding.addLog("🌌 世界稳定度: " + stabilityPct + "% 腐化: Lv." + (worldState ? worldState.corruptionLevel : 0));
  UIBinding.addLog("📜 " + world.worldBackstory.substring(0, 50) + "…");
  UIBinding.addLog("📏 " + world.worldLaw);
  await delay(2000);

  // Step 4: 世界 tagline（风格化一句话）
  var taglines = {
    "灰烬王朝": "灰烬之下，王朝仍在呼吸。",
    "深渊回廊": "你往下看时，深渊也在看你。",
    "镜面迷宫": "真实从不只有一个版本。",
    "黄金盛宴": "代价总在收获之后到来。",
    "永夜庭园": "黑暗不是空的，它只是还没被照亮。",
    "铁锈纪元": "世界锈住了，但齿轮还在转。",
    "风之摇篮": "风知道所有的路。",
  };
  var tagline = taglines[world.worldName] || "命运正在编织它的第一条线。";
  UIBinding.showMessage(
    "💫 " + tagline,
    "准备好出发了吗？",
    "· 开端 ·"
  );
  await delay(1500);


  // 初始技能三选一
  UIBinding.addLog("🌟 选择初始技能…");
  var skill = await skillSelection(
    CONFIG.INITIAL_SKILLS,
    "・ 启程 ・",
    "三道光芒从虚空中降下，选择你的初始技能…"
  );
  gs.addSkill(skill.name);
  GameDirector.onSkillSelected(skill.name);
  UIBinding.addLog("✨ 获得技能: " + skill.name);
  UIBinding.renderPlayer();

  // 开始关卡循环
  await floorLoop();
}

// ── 关卡循环 ──

async function floorLoop() {
  var gs = GameDirector.getGameState();

  while (gs.isRunning && !gs.isGameOver) {
    // 最终Boss检查：当世界腐化达到阈值，触发「观察者」事件
  var _degradation = GameDirector.getDegradationState();
  if (_degradation && _degradation.corruptionLevel >= 4 && !GameDirector.isFinalBossTriggered()) {
    GameDirector.triggerFinalBoss();
    var _worldName = GameDirector.getWorld() ? GameDirector.getWorld().worldName : "这个世界";
    
    UIBinding.renderEvent({
      type: "battle",
      theme: "终焉",
      title: "● 你终于见到了一直注视你的东西",
      description: "世界腐化达到了临界点。\n\n" + _degradation.worldFlavor + "\n\n空气凝固了。\n\n你感受到一股前所未有的压迫感——\n那不是来自前方，而是来自四面八方、来自你的体内、来自每一寸现实。\n\n它一直在注视着你。\n从你踏入这个世界的第一秒起。",
      choices: null,
    });
    UIBinding.disableChoices();
    await UIBinding.typewriter("introText", "世界腐化达到了临界点……\n\n某种东西正在苏醒。\n\n不是敌人——而是这个世界的「边界」本身。", 25);
    await delay(1200);
    UIBinding.addLog("▉▉ 世界腐化达到临界值！", "result");
    UIBinding.addLog("▉▉ 观察者 · " + _worldName + " 的凝视", "result");
    await delay(800);
    
    // 生成观察者敌人——数值极高但对应腐化难度
    var _ctx = gs.getContext();
    var _obsEnemy = await AIModule.generateEnemy(_ctx, gs.difficulty, "boss");
    _obsEnemy.name = "【观察者】" + (_worldName.length > 10 ? _worldName.substring(0, 10) + "…" : _worldName) + "的回声";
    _obsEnemy.hp = Math.round(_obsEnemy.hp * 2.5);
    _obsEnemy.atk = Math.round(_obsEnemy.atk * 2.0);
    _obsEnemy.def = Math.round(_obsEnemy.def * 2.0);
    
    UIBinding.addLog("👁 " + _obsEnemy.name + " 降临 (HP:" + _obsEnemy.hp + " ATK:" + _obsEnemy.atk + " DEF:" + _obsEnemy.def + ")", "enemy");
    await delay(600);
    
    // 直接战斗，不需要玩家选择
    var _battleResult = await UIBinding.processBattleChoice(-1, {
      text: "迎战",
      reward: {},
      risk: { hp: _obsEnemy.atk },
    }, _obsEnemy, gs, null, async function(result) {
      if (result.log && result.log.length > 0) {
        await UIBinding.addBattleLogAnimated(result.log.slice(0, 15), 400);
      }
      if (result.victory) {
        GameDirector.onEnemyDefeated(_obsEnemy.name);
        UIBinding.addLog("🏆 你击败了" + _obsEnemy.name + "！", "result");
        await delay(800);
        // 结局叙事
        UIBinding.addLog("✦ ✦ ✦", "result");
        UIBinding.addLog("世界在你面前恢复了平静。腐化的侵蚀停止了。", "narrative");
        UIBinding.addLog("你改变了这个世界——至少这一次。", "narrative");
        UIBinding.addLog("✦ ✦ ✦", "result");
        UIBinding.addLog("🌟 达成结局：击败观察者", "result");
      } else {
        UIBinding.addLog("💀 你永远无法逃离它的视线……", "enemy");
      }
    });
    
    // 无论胜负，继续游戏（战斗已更新HP）
    UIBinding.renderPlayer();
    await delay(1000);
  }
      for (var i = 0; i < CONFIG.MAX_EVENTS_PER_FLOOR; i++) {
      if (gs.checkGameOver()) break;

      UIBinding.addLog("── 第 " + gs.floor + " 关 · 事件 " + (i + 1) + "/" + CONFIG.MAX_EVENTS_PER_FLOOR + " ──");

      // 场景描述
        var sceneState = GameDirector.getSceneDescription(gs.floor, i);
      if (sceneState) {
        UIBinding.setWorldState(sceneState);
      }

      // 动态难度
      var diffAdj = GameDirector.getDifficultyAdjustment();
      DynamicDifficulty.update(gs);

      

// 生成事件
            // STEP 5：构建世界记忆上下文并传入事件生成
      var _activeFlags = GameDirector.getWorldMemoryFlags();
      var _narrativeCtx = GameDirector.getNarrativeContext();
      var worldMemoryCtx = {
        activeFlags: _activeFlags,
        narrativeContext: _narrativeCtx,
        playerHistory: GameDirector.getPlayerHistory(),
      };
      var _corruptLvl = GameDirector.getDegradationState ? GameDirector.getDegradationState().corruptionLevel || 0 : 0;
      worldMemoryCtx.corruptionLevel = _corruptLvl;
      // AI event generation (with API key) or fallback to template system
      var event;
      if (!AIModule.useMock()) {
        try {
          event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor);
          if (event) event._aiGenerated = true;
        } catch(e) {
          event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);
          if (event) event._aiGenerated = false;
        }
      } else {
        event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);
        if (event) event._aiGenerated = false;
      }

      // 注入世界场景
            GameDirector.enrichEventWithScene(event);
      // Append world memory flavor to event
      _activeFlags = GameDirector.getWorldMemoryFlags();
      if (_activeFlags.length > 0 && event.description) {
        var _flagInfo = _activeFlags.map(function(f) {
          var fi = WorldMemory.getFlagInfo(f);
          return fi ? fi.icon + " " + fi.label : f;
        }).join(" ");
        event._flagsInfo = _flagInfo;
      }

      // 等待玩家选择
      var choiceResult = await UIBinding.waitForChoice(event);
      var idx = choiceResult.index;
      var choice = choiceResult.choice;
      var evt = choiceResult.eventData;

      // 记录选择到两个系统
      var riskLvl = (choice.risk && choice.risk.hp > 20) ? 5 : (choice.risk && choice.risk.hp > 10) ? 3 : 1;
      GameDirector.onChoiceMade({ riskLevel: riskLvl, type: evt.type, hpDelta: (choice.reward ? (choice.reward.hp || 0) : 0) - (choice.risk ? (choice.risk.hp || 0) : 0) });
      // Evaluate WorldMemory flags
      var _triggeredFlags = GameDirector.evaluateWorldMemory({ riskLevel: riskLvl }, gs.floor, gs.eventsInFloor);
      if (_triggeredFlags.length > 0) {
        UIBinding.addLog('🌀 世界记忆中... ' + _triggeredFlags.join(", "));
      }
      // Inject world reaction into event if available
      var _worldReact = GameDirector.getWorldReaction();
      if (_worldReact) {
        event._worldReaction = _worldReact;
        if (event.description && event.description.indexOf("【世界反应】") < 0) {
          event.description = event.description + "\n\n【世界反应】" + _worldReact;
        }
      }

      if (evt.type === "battle") {
        await handleBattle(idx, choice, gs, diffAdj);
      } else {
        handleAdventure(idx, choice, gs);
      }

      GameDirector.onEventCompleted();
      // 推进事件计数
      gs.advanceEvent();

      // 检查死亡
      if (GameDirector.checkDeath()) {
        UIBinding.showGameOver(gs.floor);
        UIBinding.renderPlayer();
        UIBinding.addLog("💀 在第 " + gs.floor + " 关第 " + (i + 1) + " 个事件中陨落");
        // 记录 Run
        GameDirector.recordRun();
        return;
      }

      // 难度漂移日志
      if (diffAdj) UIBinding.addLog("📊 " + diffAdj.difficultyDrift.reason);
      UIBinding.renderPlayer();
    }

    // 过关
    if (!gs.isGameOver && gs.isFloorComplete()) {
      await handleFloorClear(gs);
      DynamicDifficulty.addWinStreak();
    }
  }
}

// ── 奇遇事件 ──

function handleAdventure(idx, choice, gs) {
  // 记录到 PlayerProfile
  GameDirector.onChoiceMade({ riskLevel: (choice.risk && choice.risk.hp > 20) ? 5 : 3, type: "adventure" });

  var result = UIBinding.processAdventureChoice(idx, choice, gs);

  if (result.rewardApplied) {
    UIBinding.addLog("✨ " + result.flavorText);
    var parts = buildParts(choice.reward, true);
    if (parts.length > 0) UIBinding.addLog("📈 " + parts.join(" "));
  }
  if (result.riskApplied) {
    var parts = buildParts(choice.risk, false);
    if (parts.length > 0) UIBinding.addLog("⚠️ " + parts.join(" "));
  }
}

// ── 战斗事件 ──

async function handleBattle(idx, choice, gs, diffAdj) {
  var context = gs.getContext();
  var enemyType = gs.eventsInFloor % 5 === 4 ? "elite" : "normal";

  // AI数值配置：根据难度+关卡动态生成敌人系数
  var diffConfig = await AIModule.generateDifficultyConfig(gs.difficulty, gs.floor, context);

  var enemy = await AIModule.generateEnemy(context, gs.difficulty, enemyType, diffAdj);

  // 应用AI配置调整敌人属性
  if (diffConfig) {
    enemy.hp = Math.round(enemy.hp * (diffConfig.enemyHpMult || 1.0));
    enemy.atk = Math.round(enemy.atk * (diffConfig.enemyAtkMult || 1.0));
    enemy.def = Math.round(enemy.def * (diffConfig.enemyDefMult || 1.0));
    enemy.hp = Math.max(5, enemy.hp);
    enemy.atk = Math.max(1, enemy.atk);
    enemy.def = Math.max(0, enemy.def);
  }

  if (GameDirector.getWorld()) enemy._world = GameDirector.getWorld().worldName;

  var diffDesc = diffConfig ? diffConfig.description : '';
  UIBinding.addLog("🔥 AI配置: " + (diffDesc || gs.difficulty));
  UIBinding.addLog("👹 遭遇 " + enemy.name + " (HP:" + enemy.hp + " ATK:" + enemy.atk + " DEF:" + enemy.def + ")");
  // AI\u6218\u6597\u53d9\u4e8b\u751f\u6210\uff1a\u6839\u636e\u73a9\u5bb6\u6280\u80fd\u3001\u654c\u4eba\u7c7b\u522b\u3001\u56de\u5408\u6570\u52a8\u6001\u751f\u6210
  CombatSystem.resetAiTheme();
  CombatSystem.generateCombatNarrative(gs.skills, enemy.name, enemyType, gs.floor);

UIBinding.disableChoices();
  UIBinding.showMessage(
    "⚔ 与 " + enemy.name + " 交战",
    "敌方 HP:" + enemy.hp + " ATK:" + enemy.atk + " DEF:" + enemy.def,
    "・ 战斗 ・"
  );
  await delay(600);

  var battleResult = await UIBinding.processBattleChoice(idx, choice, enemy, gs, null,         async function(result) {
          if (result.log && result.log.length > 0) {
            var displayLines = result.log.slice(0, 12);
            await UIBinding.addBattleLogAnimated(displayLines, 400);
            if (result.log.length > 12) {
              UIBinding.addLog("…（共 " + result.log.length + " 回合）", "result");
            }
          }
          if (result.victory) {
            GameDirector.onEnemyDefeated(enemy.name);
            await delay(300);
            UIBinding.addLog("🏆 击败 " + enemy.name + "！" + result.rounds + " 回合，剩余 HP " + result.finalHp, "result");
            var rewardParts = buildParts(choice.reward, true);
            if (rewardParts.length > 0) UIBinding.addLog("📈 战斗领悟: " + rewardParts.join(" "), "result");
          } else {
            UIBinding.addLog("💀 被 " + enemy.name + " 击败…", "enemy");
          }
          if (result.critsLanded > 0) UIBinding.addLog("⚡ 暴击 " + result.critsLanded + " 次", "result");
          if (result.lifestealTotal > 0) UIBinding.addLog("🩸 吸血 " + result.lifestealTotal, "result");
        });
}

// ── 过关奖励 ──

async function handleFloorClear(gs) {
  UIBinding.showFloorClear(gs.floor);
  UIBinding.disableChoices();

  GameDirector.onFloorCleared();
  await delay(800);

  var available = CONFIG.REWARD_SKILL_POOL.filter(function(r) { return !gs.skills.includes(r.name); });
  var pool = shuffleArray(available.length >= 3 ? available : CONFIG.REWARD_SKILL_POOL);
  var selected = pool.slice(0, 3);
  var choices = selected.map(function(r) {
    return { text: r.desc, reward: r.reward || {}, risk: {}, flavor: "获得了 " + r.name + "！", _name: r.name, _buff: r.buff || null };
  });

  // 使用 showSkillSelection 显示过关奖励
  var rewardSkills = selected.map(function(r) {
    return { name: r.name, desc: r.desc };
  });
  var picked = await UIBinding.showSkillSelection(
    rewardSkills,
    "🎁 三选一奖励",
    "成功通过第 " + gs.floor + " 关！选择一个奖励强化自己："
  );
  // 找到实际选择的奖励
  var pickedIdx = -1;
  for (var si = 0; si < rewardSkills.length; si++) {
    if (rewardSkills[si].name === picked.name) { pickedIdx = si; break; }
  }
  var pickedItem = selected[pickedIdx >= 0 ? pickedIdx : 0];

  if (pickedItem.reward && Object.values(pickedItem.reward).some(function(v) { return v > 0; })) {
    gs.applyReward(pickedItem.reward);
  }
  if (pickedItem.buff) {
    for (var key in pickedItem.buff) {
      if (pickedItem.buff.hasOwnProperty(key)) gs.modifyBuff(key, pickedItem.buff[key]);
    }
  }
  gs.addSkill(pickedItem.name);

  UIBinding.addLog("🎁 选择奖励: " + picked.name);

  // 三段式奖励展示
  if (picked.reward || picked.buff) {
    var statChanges = [];
    if (picked.reward) {
      for (var kr in picked.reward) {
        if (picked.reward.hasOwnProperty(kr) && picked.reward[kr] > 0) {
          statChanges.push({ key: kr, value: picked.reward[kr] });
        }
      }
    }
    if (picked.buff) {
      for (var kb in picked.buff) {
        if (picked.buff.hasOwnProperty(kb) && picked.buff[kb] > 0) {
          statChanges.push({ key: kb, value: picked.buff[kb] });
        }
      }
    }
    // 用 buff 名或奖励名生成叙事画面
    var rewardNarrations = {
      "吸血之刃": "剑刃上浮现出暗红色的纹路，它们在渴望鲜血。",
      "暴击强化": "你的瞳孔中闪过一道精光——你看到了每一击的最佳落点。",
      "荆棘之盾": "暗绿色的尖刺从护甲边缘生长出来，带着不祥的光泽。",
      "生命祝福": "你感到心脏的跳动变得更加沉稳有力。",
      "力量祝福": "肌肉纤维在撕裂与重构，身体在适应更强的力量。",
      "守护祝福": "一层淡金色的光晕在你皮肤表面一闪而逝。",
      "狂战士之血": "血液在血管中沸腾，你的视野边缘染上了红色。",
      "冰霜之心": "寒气从你的胸口扩散，呼出的气息变成了白雾。",
      "影舞者步伐": "你的脚步变得轻盈，地面在你脚下仿佛失去了重量。",
    };
    var narra = rewardNarrations[picked.name] || "新生的力量在你体内找到了位置。";
    var outcomeLines = UIBinding.buildOutcomePresentation(narra, statChanges, true);
    for (var oi = 0; oi < outcomeLines.length; oi++) {
      var cls = (oi < outcomeLines.length - 1) ? "narrative" : "result";
      UIBinding.addLog(outcomeLines[oi], cls);
    }
  }

  gs.nextFloor();
  UIBinding.renderPlayer();
  UIBinding.addLog("🏁 进入第 " + gs.floor + " 关！");
  await delay(500);
}

// ── 工具函数 ──

function delay(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }

function shuffleArray(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

function diffLabel(d) {
  return { easy: "休闲", normal: "普通", hard: "困难", highRisk: "高风险高回报" }[d] || d;
}

function buffLabel(key) {
  return { lifesteal: "吸血", critRate: "暴击", thorns: "反伤", dodge: "闪避", freeze: "冰冻", burn: "灼烧" }[key] || key;
}

function buildParts(obj, isPositive) {
  var parts = [];
  if (!obj) return parts;
  if (obj.hp > 0) parts.push((isPositive ? "HP+" : "HP-") + obj.hp);
  if (obj.atk > 0) parts.push((isPositive ? "ATK+" : "ATK-") + obj.atk);
  if (obj.def > 0) parts.push((isPositive ? "DEF+" : "DEF-") + obj.def);
  if (obj.maxHp > 0) parts.push("MaxHP+" + obj.maxHp);
  if (obj.buffs) {
    for (var k in obj.buffs) {
      if (obj.buffs[k] > 0) parts.push(buffLabel(k) + (isPositive ? "+" : "-") + Math.round(obj.buffs[k] * 100) + "%");
    }
  }
  return parts;
}

async function skillSelection(skills, title, desc) {
  // 使用新的 showSkillSelection 方法（奖励选择界面）
  var result = await UIBinding.showSkillSelection(skills, title, desc);
  return result;
}


// ── STEP 6: Demo 演示模式 ──

const DEMO_CONFIG = {
  DELAY: 1500,        // 每一步之间间隔
  TYPING_SPEED: 25,   // 打字机速度(ms/字)
  DEMO_EVENTS: 3,     // 演示事件数
  DEMO_BATTLES: 1,    // 演示战斗数
};

/**
 * Demo 演示模式：自动执行游戏流程
 * 为评委展示 AI 叙事系统的完整能力链
 */
async function demoMode() {
  UIBinding.addLog("🎬 ====== DEMO 演示模式 ======");
  UIBinding.addLog("🎬 自动展示 AI 叙事系统的完整流程");

  // 步骤1：初始化游戏
  GameDirector.initGame("normal");
  var gs = GameDirector.getGameState();
  var world = GameDirector.getWorld();

  // 设置 GameState 引用到 UIBinding
  UIBinding.setGameState(gs);

  UIBinding.clearLog();
  UIBinding.renderPlayer();

  // 世界简报（打字机效果）
  UIBinding.highlightStage("eventTitle");
  UIBinding.addLog("🛡️ 难度: 普通 (Demo)");

  var worldState = GameDirector.getDegradationState();
  if (worldState) UIBinding.setWorldState(worldState);

    // 展示世界生成（增强版开场）
  // Step 1: 种子
  UIBinding.renderEvent({
    type: "adventure",
    theme: "种子生成",
    title: "⚙ 生成世界种子中...",
    description: "",
    choices: null,
  });
  await UIBinding.typewriter("introText", "正在唤醒世界的底层规则...\n根据时间、难度和你的过往构建叙事坐标。", 20);
  await delay(600);
  UIBinding.addLog("🌱 世界种子: " + world.seedId);
  await delay(400);

  // Step 2: 世界名称
  UIBinding.renderEvent({
    type: "adventure",
    theme: "世界形成",
    title: "🏛 世界命名中...",
    description: "",
    choices: null,
  });
  await UIBinding.typewriter("introText", "《 " + world.worldName + " 》", 60);
  await delay(800);
  UIBinding.addLog("📛 世界名称: 《" + world.worldName + "》");
  await delay(400);

  // Step 3: 世界状态
  var worldState = GameDirector.getDegradationState();
  if (worldState) UIBinding.setWorldState(worldState);
  var stabilityPct = Math.round((1 - (worldState ? worldState.corruptionLevel / 4 : 0)) * 100);
  var corruptionIcon = ["⬜", "🟨", "🟧", "🟥", "⬛"][worldState ? worldState.corruptionLevel : 0];
  var stateText = "稳定度 " + stabilityPct + "%  " + corruptionIcon + " 腐化等级 " + (worldState ? worldState.corruptionLevel : 0);
  UIBinding.renderEvent({
    type: "adventure",
    theme: "世界状态",
    title: "🔮 " + world.worldName + " · " + world.seedId,
    description: stateText + "\n\n" + world.worldBackstory.substring(0, 100) + "…\n\n📏 " + world.worldLaw,
    choices: null,
  });
  await UIBinding.typewriter("introText", stateText + "\n\n世界档案载入完成。", 30);
  await delay(500);
  var taglines = {
    "灰烬王朝": "灰烬之下，王朝仍在呼吸。",
    "深渊回廊": "你往下看时，深渊也在看你。",
    "镜面迷宫": "真实从不只有一个版本。",
    "黄金盛宴": "代价总在收获之后到来。",
    "永夜庭园": "黑暗不是空的，它只是还没被照亮。",
    "铁锈纪元": "世界锈住了，但齿轮还在转。",
    "风之摇篮": "风知道所有的路。",
  };
  var tagline = taglines[world.worldName] || "命运正在编织它的第一条线。";
  UIBinding.showMessage("💫 " + tagline, "准备好出发了吗？", "· 开端 ·");
  await delay(1200);
  UIBinding.addLog("📛 世界: 《" + world.worldName + "》稳定度 " + stabilityPct + "%");
  UIBinding.clearHighlight();

  // 步骤2：初始技能三选一（自动选第一个）
  UIBinding.highlightStage("introText");
  UIBinding.renderEvent({
    type: "adventure",
    theme: "启程",
    title: "・ 启程 ・",
    description: "",
    choices: null,
  });
  await UIBinding.typewriter("introText", "三道光芒从虚空中降下，选择你的初始技能…", DEMO_CONFIG.TYPING_SPEED);
  await delay(800);
  // 自动选择第一个技能
  var skill = CONFIG.INITIAL_SKILLS[0];
  gs.addSkill(skill.name);
  GameDirector.onSkillSelected(skill.name);
  UIBinding.addLog("✨ Demo 自动选择: " + skill.name);
  UIBinding.renderPlayer();
  await delay(DEMO_CONFIG.DELAY);
  UIBinding.clearHighlight();

  // 步骤3：执行演示事件循环（3个奇遇事件 + 1场战斗）
  for (var ei = 0; ei < DEMO_CONFIG.DEMO_EVENTS; ei++) {
    if (gs.checkGameOver()) break;

    UIBinding.highlightStage("eventTitle");
    UIBinding.addLog("── 演示事件 " + (ei + 1) + "/" + DEMO_CONFIG.DEMO_EVENTS + " ──");

    // 世界场景
    var sceneState = GameDirector.getSceneDescription(gs.floor, ei);
    if (sceneState) UIBinding.setWorldState(sceneState);

    // 动态难度
    var diffAdj = GameDirector.getDifficultyAdjustment();

    // 构建世界记忆上下文
    var _activeFlags = GameDirector.getWorldMemoryFlags();
    var _narrativeCtx = GameDirector.getNarrativeContext();
    var worldMemoryCtx = {
      activeFlags: _activeFlags,
      narrativeContext: _narrativeCtx,
      playerHistory: GameDirector.getPlayerHistory(),
    };

    // 生成事件
    var event;
      if (!AIModule.useMock()) {
        try { event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor); if (event) event._aiGenerated = true; } catch(e) { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }
      } else { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }
    GameDirector.enrichEventWithScene(event);

    // 打字机展示事件
    UIBinding.renderEvent({
      type: event.type,
      theme: event.theme,
      title: event.title || "",
      description: "",
      choices: null,
    });

    // 逐段打字机展示
    await UIBinding.typewriter("introText", event.intro || event.description || "发生了什么…", DEMO_CONFIG.TYPING_SPEED);
    await delay(400);
    if (event.hook) {
      await UIBinding.typewriter("hookText", event.hook, DEMO_CONFIG.TYPING_SPEED);
    }
    await delay(600);
    UIBinding.clearHighlight();

    // 展示选项（但不选，展示后自动选第一个）
    if (event.choices && event.choices.length > 0) {
      UIBinding.highlightStage("choicesPanel");
      UIBinding.renderChoices(event.choices, null);
      await delay(1200);

      // 自动选择第一个选项
      var choice = event.choices[0];
      UIBinding.disableChoices();

      // 展示选择叙事
      if (choice.rewardNarration) {
        UIBinding.addLog("→ Demo 选择: " + choice.text);
        await UIBinding.typewriter("introText", choice.rewardNarration, DEMO_CONFIG.TYPING_SPEED);
      }

      // 记录选择到所有系统
      var riskLvl = (choice.risk && choice.risk.hp > 20) ? 5 : (choice.risk && choice.risk.hp > 10) ? 3 : 1;
      GameDirector.onChoiceMade({
        riskLevel: riskLvl,
        type: event.type || "adventure",
        hpDelta: (choice.reward ? (choice.reward.hp || 0) : 0) - (choice.risk ? (choice.risk.hp || 0) : 0),
        choiceText: choice.text,
      });

      // 应用奖励 / 风险
      if (choice.reward) gs.applyReward(choice.reward);
      if (choice.risk) gs.applyRisk(choice.risk);
      gs.advanceEvent();

      UIBinding.renderPlayer();
      UIBinding.addLog("📊 HP:" + gs.hp + " ATK:" + gs.atk + " DEF:" + gs.def);
      await delay(DEMO_CONFIG.DELAY);
      UIBinding.clearHighlight();
    }
  }

  // 步骤4：演示战斗（强制一场）
  UIBinding.highlightStage("eventTitle");
  UIBinding.addLog("── 演示战斗 ──");
  var diffAdj2 = GameDirector.getDifficultyAdjustment();
  var worldMemoryCtx2 = {
    activeFlags: GameDirector.getWorldMemoryFlags(),
    narrativeContext: GameDirector.getNarrativeContext(),
    playerHistory: GameDirector.getPlayerHistory(),
  };
  var battleEvent = await EventSystem.generateBattleEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj2, worldMemoryCtx2);
  GameDirector.enrichEventWithScene(battleEvent);

  // 展示战斗事件叙事
  UIBinding.renderEvent({
    type: "battle",
    theme: "战斗",
    title: "⚔ " + (battleEvent.title || "遭遇战"),
    description: "",
    choices: null,
  });
  await UIBinding.typewriter("introText", battleEvent.intro || "敌人出现了！", DEMO_CONFIG.TYPING_SPEED);
  await delay(600);
  UIBinding.clearHighlight();

  // 执行战斗
  var enemy = battleEvent._battleData.enemy;
  UIBinding.addLog("👹 遭遇 " + enemy.name + " (HP:" + enemy.hp + " ATK:" + enemy.atk + " DEF:" + enemy.def + ")");

  var battleResult = CombatSystem.simulateCombat({
    hp: gs.hp, atk: gs.atk, def: gs.def, maxHp: gs.maxHp,
    critRate: gs.buffs.critRate || 0,
    lifesteal: gs.buffs.lifesteal || 0,
    thorns: gs.buffs.thorns || 0,
  }, enemy, {});

  // 战斗叙事日志（逐行动画 0.4s）
  UIBinding.highlightStage("logArea");
  UIBinding.addLog("⚔ 战斗开始！", "result");
  if (battleResult.log && battleResult.log.length > 0) {
    var logLines = battleResult.log.slice(0, 12);
    await UIBinding.addBattleLogAnimated(logLines, 400);
    if (battleResult.log.length > 12) UIBinding.addLog("…（共 " + battleResult.log.length + " 回合）", "result");
  }

  // 战斗结果
  if (battleResult.victory) {
    GameDirector.onEnemyDefeated(enemy.name);
    gs.hp = battleResult.finalHp;
    gs._clampHp();
    UIBinding.addLog("🏆 击败 " + enemy.name + "！" + battleResult.rounds + " 回合，剩余 HP " + battleResult.finalHp);
    if (battleResult.critsLanded > 0) UIBinding.addLog("⚡ 暴击 " + battleResult.critsLanded + " 次");
    if (battleResult.lifestealTotal > 0) UIBinding.addLog("🩸 吸血 " + battleResult.lifestealTotal);
  } else {
    UIBinding.addLog("💀 被 " + enemy.name + " 击败…");
  }
  UIBinding.renderPlayer();
  await delay(DEMO_CONFIG.DELAY);
  UIBinding.clearHighlight();

  // 步骤5：进入下一层（过关展示）
  UIBinding.highlightStage("eventTitle");
  gs.nextFloor();
  UIBinding.renderPlayer();
  UIBinding.addLog("🏁 Demo 演示: 进入第 " + gs.floor + " 关！");

  // 展示过关奖励（自动选择）
  var rewardPool = shuffleArray(CONFIG.REWARD_SKILL_POOL).slice(0, 3);
  var pickedItem = rewardPool[0];
  if (pickedItem.reward) gs.applyReward(pickedItem.reward);
  if (pickedItem.buff) {
    for (var key in pickedItem.buff) {
      if (pickedItem.buff.hasOwnProperty(key)) gs.modifyBuff(key, pickedItem.buff[key]);
    }
  }
  gs.addSkill(pickedItem.name);
  UIBinding.addLog("🎁 Demo 选择奖励: " + pickedItem.name);
  UIBinding.renderPlayer();
  await delay(DEMO_CONFIG.DELAY);
  UIBinding.clearHighlight();

  // 演示结束
  UIBinding.showMessage(
    "🎬 Demo 演示结束",
    "成功展示了：\n• AI 世界生成\n• 分层叙事事件\n• 世界记忆与连锁\n• 叙事化战斗\n• 动态难度与奖励\n\n点击「开始冒险」体验完整游戏。",
    "路 完 路"
  );
  UIBinding.addLog("🎬 Demo 演示完成！展示了 AI 叙事系统的完整能力链");
  UIBinding.renderPlayer();
}
// 导出
window.startGame = startGame;
window.demoMode = demoMode;



// --- DOM ready ---
var _profile = (typeof PlayerProfile !== 'undefined') ? PlayerProfile.load() : null;
document.addEventListener('DOMContentLoaded', function () {
  UIBinding.init(null);
  var ctx = PlayerProfile.getContext(_profile);
  if (ctx.totalRuns > 0) {
    document.getElementById('eventTitle').textContent = '欢迎回来，勇者';
    document.getElementById('introText').innerHTML = '总闯关 ' + ctx.totalRuns + ' 次 | 胜率: ' + Math.round(ctx.winRate * 100) + '%<br>平均到达: 第 ' + ctx.avgFloorReached + ' 关 | 风格: ' + ctx.mostUsedStyle;
  }
  var currentDifficulty = 'normal';
  document.querySelectorAll('.btn-diff').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.btn-diff').forEach(function(b) { b.classList.remove('active'); });
      this.classList.add('active');
      currentDifficulty = this.dataset.diff;
    });
  });
  document.getElementById('saveApiKeyBtn').addEventListener('click', function() {
    var key = document.getElementById('apiKeyInput').value.trim();
    if (key) {
      localStorage.setItem('openai_api_key', key);
      document.getElementById('apiKeyStatus').textContent = '✓ API Key 已保存';
      document.getElementById('apiKeyStatus').style.color = '#60a070';
      document.getElementById('apiKeyRow').style.display = 'none';
    } else {
      localStorage.removeItem('openai_api_key');
      document.getElementById('apiKeyStatus').textContent = '已清空API Key，将使用模板事件';
      document.getElementById('apiKeyStatus').style.color = '#8a7a6a';
    }
  });
  // 初始化API Key状态
  (function() {
    var savedKey = localStorage.getItem('openai_api_key');
    if (savedKey) {
      document.getElementById('apiKeyInput').value = savedKey;
      document.getElementById('apiKeyStatus').textContent = '✓ API Key 已设置，将使用AI生成';
      document.getElementById('apiKeyStatus').style.color = '#60a070';
    } else {
      document.getElementById('apiKeyStatus').textContent = '未设置API Key，将使用模板事件';
      document.getElementById('apiKeyStatus').style.color = '#6a7a8a';
    }
  })();
  document.getElementById('startBtn').addEventListener('click', async function () {
    var btn = this; btn.disabled = true; btn.textContent = '冒险中...';
    document.querySelectorAll('.btn-diff').forEach(function(b) { b.style.display = 'none'; });
    try { await window.startGame(currentDifficulty); } catch(e) { console.error(e); UIBinding.addLog('❌ ' + (e.message || '未知错误')); }
    btn.disabled = false; btn.textContent = '重新开始';
    document.querySelectorAll('.btn-diff').forEach(function(b) { b.style.display = ''; });
  });
  document.getElementById('demoBtn').addEventListener('click', async function () {
    var btn = this; var startBtn = document.getElementById('startBtn'); startBtn.disabled = true; btn.disabled = true; btn.textContent = '演示中...';
    document.querySelectorAll('.btn-diff').forEach(function(b) { b.style.display = 'none'; });
    try { await window.demoMode(); } catch(e) { console.error('Demo error:', e); }
    btn.disabled = false; btn.textContent = 'Demo 演示'; startBtn.disabled = false;
    document.querySelectorAll('.btn-diff').forEach(function(b) { b.style.display = ''; });
  });
  var dh = document.getElementById('directorHeader');
  if (dh) {
    dh.addEventListener('click', function() {
      var db = document.getElementById('directorBody'); var dt = document.getElementById('directorToggle');
      if (db && dt) { db.classList.toggle('show'); dt.textContent = db.classList.contains('show') ? '收起' : '展开'; if (db.classList.contains('show') && typeof refreshDirectorPanel === 'function') refreshDirectorPanel(); }
    });
  }
  document.getElementById('exportPromptBtn').addEventListener('click', function() { if (typeof AIModule !== 'undefined' && AIModule.exportPromptLog) AIModule.exportPromptLog(); });
  document.getElementById('promptPanelClose').addEventListener('click', function() { document.getElementById('promptLogPanel').classList.remove('show'); });
  document.getElementById('promptPanelHeader').addEventListener('click', function(e) {
    if (e.target && e.target.classList.contains('panel-close')) return;
    var p = document.getElementById('promptLogPanel'); p.classList.toggle('show');
    if (p.classList.contains('show') && typeof refreshPromptLog === 'function') refreshPromptLog();
  });
  window.refreshPromptLog = function() {
    var c = document.getElementById('promptLogContent'); if (!c) return;
    var logs = (typeof AIModule !== 'undefined' && AIModule.getPromptLogs) ? AIModule.getPromptLogs() : [];
    var ce = document.getElementById('promptCount'); if (ce) ce.textContent = '(' + logs.length + ')';
    if (logs.length === 0) { c.innerHTML = '<div style="color:#5a6a8a;font-size:11px;padding:8px;text-align:center">\u6682\u65e0\u8c03\u7528\u8bb0\u5f55</div>'; return; }
    var h = ''; var rev = logs.slice().reverse();
    for (var i = 0; i < rev.length; i++) {
      var l = rev[i];
      var time = (l.timestamp || '').substring(11, 19);
      var mb = l.isMock ? ' <span class="pe-mock">[MOCK]</span>' : ' <span style="color:#60a070;font-size:9px">[API]</span>';
      var typeMap = { event:"\u4e8b\u4ef6", difficultyConfig:"\u6570\u503c", balance:"\u5e73\u8861", combatNarrative:"\u6218\u6597", profile_director:"\u7528\u6237\u753b\u50cf" };
      var typeLabel = typeMap[l.type] || l.type;
      var elapsed = l.elapsed ? ' <span class="pe-elapsed">\u23f1' + l.elapsed + 'ms</span>' : '';
      var detailId = 'pd_' + i;
      var borderColor = l.isMock ? '#4a5a4a' : '#5a7a8a';
      h += '<div class="prompt-entry" style="border-left:2px solid ' + borderColor + ';padding:4px 8px;margin:3px 0">';
      h += '  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">';
      h += '    <span class="pe-time">' + time + '</span>';
      h += '    <span class="pe-type">' + typeLabel + '</span>' + mb + elapsed;      h += '    <span class="pe-expand">[\u8be6\u60c5]</span>';
      h += '  </div>';
      h += '  <div style="font-size:10px;color:#5a6a7a;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:340px">' + (l.inputPrompt ? l.inputPrompt.substring(0, 80) : '') + '</div>';
      h += '  <div class="pe-detail" id="' + detailId + '">' + JSON.stringify({ type:l.type, timestamp:l.timestamp, floor:l.floor, isMock:l.isMock, elapsed:l.elapsed, input:l.inputPrompt, output:l.outputJSON }, null, 2) + '</div>';
      h += '</div>';
    }
    c.innerHTML = h;
    // 展开/折叠事件委托
    c.onclick = function(e) {
      var t = e.target;
      if (t.classList.contains('pe-expand')) {
        var cell = t.closest('.prompt-entry');
        if (cell) {
          var detail = cell.querySelector('.pe-detail');
          if (detail) {
            detail.classList.toggle('show');
            t.textContent = detail.classList.contains('show') ? '[\u6536\u8d77]' : '[\u8be6\u60c5]';
          }
        }
      }
    };
    var scrollBtn = document.getElementById('promptScrollBtn');
    if (scrollBtn && scrollBtn.classList.contains('active')) {
      c.scrollTop = c.scrollHeight;
    }
  };
  // 自动滚动按钮事件
  var psb = document.getElementById('promptScrollBtn');
  if (psb) {
    psb.addEventListener('click', function() {
      this.classList.toggle('active');
      this.innerHTML = this.classList.contains('active') ? '↓ 自动滚动' : '▲ 手动';
      if (this.classList.contains('active')) {
        var pc = document.getElementById('promptLogContent');
        if (pc) pc.scrollTop = pc.scrollHeight;
      }
    });
  }
  // 实时刷新 (2秒间隔)
  setInterval(function() {
    var p = document.getElementById('promptLogPanel');
    if (p && p.classList.contains('show') && typeof refreshPromptLog === 'function') refreshPromptLog();
  }, 2000);
});
window.refreshDirectorPanel = function() {
  var profile = PlayerProfile.load(); if (!profile) return;
  var ctx = PlayerProfile.getContext(profile); var rp = DynamicContentDirector.generateRunProfile(ctx);
  var sm = { aggressive: '激进进攻', balanced: '均衡发展', defensive: '防守反击' };
  var rpct = Math.round((ctx.preferredRisk || 0.5) * 100);
  var rl = rpct >= 70 ? '高风险偏好(' + rpct + '%)' : rpct >= 40 ? '中等风险(' + rpct + '%)' : '保守型(' + rpct + '%)';
  function se(id, t) { var el = document.getElementById(id); if (el) el.textContent = t; }
  se('dirStyle', sm[ctx.mostUsedStyle] || '均衡发展'); se('dirRisk', rl); se('dirAvgFloor', '第 ' + (ctx.avgFloorReached || 1) + ' 关');
  se('dirDeathCauses', (ctx.deathCauses && ctx.deathCauses.length > 0) ? ctx.deathCauses.join('、') : '暂无记录');
  se('dirTheme', rp.recommendedTheme || '默认'); se('dirEnemyBias', rp.difficultyAdjustment.enemyBias || '正常');
  se('dirRewardBias', rp.difficultyAdjustment.rewardBias || '平衡'); se('dirRiskBias', rp.difficultyAdjustment.riskBias || '标准');
  se('dirTone', rp.narrativeTone || '探索');
  var nar = ctx.totalRuns > 0 ? (ctx.mostUsedStyle === 'aggressive' ? '你习惯于正面突破，建议适当关注防御成长。' : ctx.mostUsedStyle === 'defensive' ? '你偏向稳妥推进，可以在关键时刻尝试高风险选项。' : '你的风格灵活多变，适合根据局势调整策略。') + ' ' + (ctx.preferredRisk > 0.7 ? '你对风险的容忍度很高——世界已经注意到了这一点。' : ctx.preferredRisk < 0.3 ? '你每一步都小心翼翼——但你无法永远避开所有危险。' : '你保持着谨慎与勇气的平衡——这是生存的关键。') : '这是你的第一次旅程。世界对每一个新来者都保持中立——但不会一直如此。';
  if (ctx.deathCauses && ctx.deathCauses.length > 0) { var ld = ctx.deathCauses[0]; if (ld.indexOf('greedy') >= 0) nar += ' 上一次，贪婪让你付出了代价。'; else if (ld.indexOf('def') >= 0) nar += ' 薄弱的防御是上一局的致命伤。'; else if (ld.indexOf('overwhelmed') >= 0) nar += ' 你被数量压制了。'; else nar += ' 失败是这个世界最好的老师。'; }
  se('dirNarrative', nar);
};





