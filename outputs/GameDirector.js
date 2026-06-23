/**
 * GameDirector.js — 核心游戏导演系统
 * ================================================
 * 统一管理 Roguelike 所有系统的生命周期和数据流。
 *
 * 数据流闭环：
 *   PlayerProfile → SeedGenerator → WorldGenerator → DynamicContentDirector
 *     → DynamicDifficulty → EventSystem/AIModule/CombatSystem
 *     → PlayerProfile.recordRun (反馈闭环)
 * ================================================
 */
const GameDirector = (() => {
  // ── 游戏运行状态 ──
  let _gs = null;             // GameState 实例
  let _profile = null;        // PlayerProfile
  let _runProfile = null;     // DynamicContentDirector output
  let _seed = 0;              // SeedGenerator output
  let _world = null;          // WorldGenerator output
  let _diffAdj = null;        // DynamicDifficulty latest adjustment
  let _sceneDesc = "";        // World scene description

  // Per-run tracking
  let _runStartTime = 0;
  let _eventsCount = 0;
  let _enemiesDefeated = 0;
  let _lastDeathCause = null;
  let _finalBossTriggered = false;
  let _style = "balanced";
  let _runIndex = 0;

  // ── 1. 初始化新游戏 ──

  /**
   * 一键启动新游戏
   * @param {string} difficulty - easy/normal/hard/highRisk
   */
  function initGame(difficulty) {
    // 加载玩家画像
    _profile = PlayerProfile.load();
    _runIndex = (_profile ? _profile.totalRuns || 0 : 0) + 1;

    // 重置 GameState
    _gs = new GameState();
    _gs.reset(difficulty);
    _gs.maxEventsPerFloor = 5;
    _gs.isRunning = true;

    // 动态内容导演生成 run profile
    const profileCtx = PlayerProfile.getContext(_profile);
    _runProfile = DynamicContentDirector.generateRunProfile(profileCtx);

    // 生成种子
    _seed = SeedGenerator.generate({
      difficulty: difficulty,
      runIndex: _runIndex,
    });

    // 生成世界框架
    _world = WorldGenerator.generateWorld(_seed, difficulty, _runProfile);
    window._currentWorld = _world;

    // 重置动态难度
    DynamicDifficulty.reset();
    WorldMemory.reset();

    // 重置本轮追踪变量
    _runStartTime = Date.now();
    _eventsCount = 0;
    _enemiesDefeated = 0;
    _lastDeathCause = null;
    _style = "balanced";
    _finalBossTriggered = false;
  }

  // ── 2. 获取各系统输出 ──

  function getGameState() { return _gs; }

  function getWorld() { return _world; }

  function getRunProfile() { return _runProfile; }

  function getSeed() { return _seed; }

  
  function getSceneDescription(floor, eventIdx) {
    // Use WorldDegradationModel to generate based on floor + death stats
    var deathCount = _profile ? _profile.totalRuns || 0 : 0;
    var playTime = _profile ? _profile.playTime || 0 : 0;
    var ws = WorldDegradationModel.getWorldState(floor, playTime, deathCount);
    _sceneDesc = ws.worldFlavor;
    // Also update world with degradation info
    if (_world) {
      _world._corruptionLevel = ws.corruptionLevel;
      _world._narrativeTone = ws.narrativeTone;
      _world._worldEvolution = ws.worldEvolution;
    }
    // Return full state object for UIBinding.setWorldState
    return ws;
  }


  /**
   * 获取当前难度调整
   */
  function getDifficultyAdjustment() {
    if (_gs) DynamicDifficulty.update(_gs);
    _diffAdj = DynamicDifficulty.calculate();
    window._currentDifficultyAdjustment = _diffAdj;
    return _diffAdj;
  }

  // ── 3. 记录事件 ──

  function onSkillSelected(skillName) {
    if (skillName === "\u70C8\u7130\u65A9" || skillName === "\u70C8\u7130\u65A9") {
      _style = "aggressive";
    } else if (skillName === "\u5BD2\u51B0\u7532" || skillName === "\u8346\u68D8\u4E4B\u76FE") {
      _style = "defensive";
    } else {
      _style = "balanced";
    }
  }

  function onChoiceMade(choiceData) {
    // 记录到 PlayerProfile
    const p = PlayerProfile.load();
    PlayerProfile.recordChoice(p, choiceData);
    // 记录到 DynamicDifficulty
    DynamicDifficulty.recordChoice(choiceData);
    // STEP 5：记录到 WorldMemory
    if (choiceData) {
      choiceData.floor = _gs ? _gs.floor : 0;
      WorldMemory.recordChoice(choiceData);
    }
  }

    function onEnemyDefeated(enemyName) {
    _enemiesDefeated++;
    // STEP 5：世界记忆记录被击败的敌人
    if (enemyName) {
      WorldMemory.recordKill(enemyName);
    }
  }

  function onEventCompleted() {
    _eventsCount++;
  }

  function onFloorCleared() {
    DynamicDifficulty.addWinStreak();
  }

  /**
   * 记录死亡原因
   */
  function checkDeath() {
    if (!_gs || _gs.hp > 0) return false;
    if (_gs.def < 3) _lastDeathCause = "low_def";
    else if (_gs.floor <= 3) _lastDeathCause = "early_collapse";
    else _lastDeathCause = "overwhelmed";
    return true;
  }

  /**
   * 游戏结束时记录 run 到 PlayerProfile
   */
  function recordRun() {
    const p = PlayerProfile.load();
    PlayerProfile.recordRun(p, {
      victory: false,
      floor: _gs ? _gs.floor : 1,
      difficulty: _gs ? _gs.difficulty : "normal",
      deathCause: _lastDeathCause || "unknown",
      playTime: Math.round((Date.now - _runStartTime) / 1000),
      eventsCount: _eventsCount,
      enemiesDefeated: _enemiesDefeated,
      playStyle: _style,
    });
    PlayerProfile.save(p);
  }

  // ── 4. 场景描述在事件中的注入 ──

  function enrichEventWithScene(event) {
    if (_sceneDesc && event && event.description) {
      event._sceneAtmosphere = _sceneDesc;
      if (event.description.indexOf("\u3010") < 0) {
        event.description = "\u3010" + _sceneDesc + "\u3011\n\n" + event.description;
      }
    }
    return event;
  }

  // ── 5. 调试/摘要 ──

  
  function getDegradationState() {
    var deathCount = _profile ? _profile.totalRuns || 0 : 0;
    var playTime = _profile ? _profile.playTime || 0 : 0;
    var floor = _gs ? _gs.floor : 1;
    return WorldDegradationModel.getWorldState(floor, playTime, deathCount);
  }
function isFinalBossTriggered() { return _finalBossTriggered; }
  function triggerFinalBoss() { _finalBossTriggered = true; }

function getSummary() {
    return {
      runIndex: _runIndex,
      seed: _seed,
      seedId: _seed ? _seed.toString(16).substring(0, 8) : "00000000",
      world: _world ? _world.worldName : "unknown",
      style: _style,
      floor: _gs ? _gs.floor : 0,
      hp: _gs ? _gs.hp : 0,
      diffTrend: _diffAdj ? _diffAdj.difficultyDrift.trend : "stable",
    };
  }

  return {
    initGame,
    getGameState,
    getWorld,
    getRunProfile,
    getSeed,
    getSceneDescription,
    getDegradationState,
    getDifficultyAdjustment,
    onSkillSelected,
    onChoiceMade,
    onEnemyDefeated,
    onEventCompleted,
    onFloorCleared,
    checkDeath,
    recordRun,
    enrichEventWithScene,
    getWorldMemoryFlags: function() { return WorldMemory.getActiveFlags(); },
    evaluateWorldMemory: function(choice, floor, eventsCount) {
      return WorldMemory.evaluateTriggers(choice, floor, eventsCount);
    },
    getWorldReaction: function() { return WorldMemory.getWorldReactionText(); },
        getEventModifiers: function() { return WorldMemory.getEventModifiers(); },
    getNarrativeContext: function() { return WorldMemory.getNarrativeContext(); },
    getPlayerHistory: function() { return WorldMemory.getPlayerHistory(); },
    isFinalBossTriggered: isFinalBossTriggered,
    triggerFinalBoss: triggerFinalBoss,
    getSummary: getSummary,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = GameDirector;
}
