
/**
 * GameState.js — Roguelike 游戏核心状态系统
 * ================================================
 * 纯逻辑类，不含任何 UI 渲染代码。
 * 管理玩家属性、关卡系统、buff 系统、数值边界保护。
 *
 * 与 aiModule.js 的接口约定：
 *   generateEvent(state, difficulty) ← 接收 GameState.getContext()
 *   generateEnemy(state, difficulty, type) ← 接收 GameState.getContext()
 *   generateBalance(difficulty) ← 直接调用
 * ================================================
 */

class GameState {
  // ─────────────── 构造函数 & 默认值 ───────────────

  constructor() {
    this.reset();
  }

  /**
   * 重置所有状态到初始值（开始新游戏时调用）
   */
  reset(difficulty = 'normal') {
    // ── 玩家基础属性 ──
    this.hp = 100;
    this.maxHp = 100;
    this.atk = 10;
    this.def = 5;

    // ── 技能与 Buff ──
    /** @type {string[]} 已获得的技能名称列表 */
    this.skills = [];

    /** @type {Object<string, number>} 生效中的 buff 层数/数值
     *  支持：lifesteal, critRate, thorns, dodge, freeze, burn
     */
    this.buffs = {
      lifesteal: 0,   // 吸血比例（0~1）
      critRate: 0,    // 暴击率（0~1）
      thorns: 0,      // 反伤比例（0~1）
      dodge: 0,       // 闪避率（0~1）
      freeze: 0,      // 冻结概率（0~1）
      burn: 0,        // 灼烧每回合伤害系数（0~1）
    };

    // ── 关卡系统 ──
    this.floor = 1;                 // 当前关卡数（从 1 开始）
    this.eventsInFloor = 0;         // 本关已触发事件数
    this.maxEventsPerFloor = 5;     // 每关最大事件数

    // ── 状态控制 ──
    this.isRunning = false;         // 游戏是否运行中
    this.isChoosing = false;        // 是否在等待玩家选择
    this.isGameOver = false;        // 是否已失败
    this.difficulty = difficulty;   // 当前难度

    // ── 统计数据 ──
    this.totalFloorsCleared = 0;
    this.totalEventsResolved = 0;
    this.totalEnemiesDefeated = 0;
  }

  // ─────────────── 数值边界保护 ───────────────

  /**
   * 将值限制在 [min, max] 范围内
   */
  static clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * 安全地叠加 HP 变化（上限为 maxHp，下限为 0）
   */
  _clampHp() {
    this.hp = GameState.clamp(this.hp, 0, this.maxHp);
  }

  /**
   * 安全地叠加属性变化
   */
  _clampStats() {
    this.atk = GameState.clamp(this.atk, 1, 9999);
    this.def = GameState.clamp(this.def, 0, 9999);
    this.maxHp = GameState.clamp(this.maxHp, 1, 99999);
  }

  /**
   * 安全地叠加 buff 层数
   */
  _clampBuffs() {
    for (const key of Object.keys(this.buffs)) {
      // lifesteal / critRate / dodge / thorns / freeze 上限 0.9
      // burn 上限 2.0（叠层）
      const upper = key === 'burn' ? 2.0 : 0.9;
      this.buffs[key] = GameState.clamp(this.buffs[key], 0, upper);
    }
  }

  // ─────────────── Buff 操作 ───────────────

  /**
   * 修改某个 buff 的值（叠加方式）
   * @param {string} key - buff 名称
   * @param {number} delta - 变化量（可为负数）
   */
  modifyBuff(key, delta) {
    if (!(key in this.buffs)) {
      console.warn(`[GameState] 未知 buff: ${key}`);
      return;
    }
    this.buffs[key] += delta;
    this._clampBuffs();
  }

  /**
   * 设置 buff 为精确值
   * @param {string} key - buff 名称
   * @param {number} value - 精确值
   */
  setBuff(key, value) {
    if (!(key in this.buffs)) {
      console.warn(`[GameState] 未知 buff: ${key}`);
      return;
    }
    this.buffs[key] = value;
    this._clampBuffs();
  }

  // ─────────────── 技能操作 ───────────────

  /**
   * 获得一个新技能
   * @param {string} skillName
   */
  addSkill(skillName) {
    if (!skillName) return;
    this.skills.push(skillName);
    // 技能附带默认 buff 效果（可扩展）
    this._applySkillBuffs(skillName);
  }

  /**
   * 技能 → buff 映射（根据技能名称自动添加对应 buff）
   * 当游戏中有更复杂的技能系统时，此方法可以扩展
   */
  _applySkillBuffs(skillName) {
    const mapping = {
      '烈焰斩':       () => this.modifyBuff('burn', 0.15),
      '寒冰甲':       () => this.modifyBuff('freeze', 0.25),
      '雷影步':       () => this.modifyBuff('dodge', 0.20),
      '吸血之刃':     () => this.modifyBuff('lifesteal', 0.25),
      '暴击强化':     () => this.modifyBuff('critRate', 0.20),
      '荆棘之盾':     () => this.modifyBuff('thorns', 0.30),
    };
    const fn = mapping[skillName];
    if (fn) fn();
  }

  // ─────────────── 关卡系统 ───────────────

  /**
   * 进入下一关
   */
  nextFloor() {
    this.floor += 1;
    this.eventsInFloor = 0;
    this.totalFloorsCleared += 1;

    // 每关成长：基础属性略微提升
    this.maxHp += 5;
    this.hp = Math.min(this.hp + 10, this.maxHp); // 过关回血
    this.atk += 1;
    this.def += 1;
    this._clampStats();
  }

  /**
   * 触发了一个事件（内部计数）
   * @returns {boolean} 本关是否还有剩余事件
   */
  advanceEvent() {
    this.eventsInFloor += 1;
    this.totalEventsResolved += 1;
    return this.eventsInFloor < this.maxEventsPerFloor;
  }

  /**
   * 本关事件是否已触发完毕
   */
  isFloorComplete() {
    return this.eventsInFloor >= this.maxEventsPerFloor;
  }

  // ─────────────── 奖励 / 风险应用 ───────────────

  /**
   * 应用奖励（奇遇正面结果或战斗胜利奖励）
   * @param {object} reward - 奖励对象
   * @param {number} [reward.hp] - 回复生命
   * @param {number} [reward.maxHp] - 提升生命上限
   * @param {number} [reward.atk] - 提升攻击
   * @param {number} [reward.def] - 提升防御
   * @param {string} [reward.skill] - 获得技能
   * @param {object} [reward.buffs] - buff 变化，键值对
   * @param {number} [reward.gold] - 金币（预留字段）
   */
  applyReward(reward = {}) {
    if (reward.hp) {
      this.hp += reward.hp;
    }
    if (reward.maxHp) {
      this.maxHp += reward.maxHp;
      // 同时等额回复
      this.hp += reward.maxHp;
    }
    if (reward.atk) {
      this.atk += reward.atk;
    }
    if (reward.def) {
      this.def += reward.def;
    }
    if (reward.skill) {
      this.addSkill(reward.skill);
    }
    if (reward.buffs) {
      for (const [key, val] of Object.entries(reward.buffs)) {
        this.modifyBuff(key, val);
      }
    }

    this._clampHp();
    this._clampStats();
  }

  /**
   * 应用风险/惩罚（奇遇负面或战斗扣血）
   * @param {object} risk - 风险对象
   * @param {number} [risk.hp] - 扣除生命（正值表示扣血量）
   * @param {number} [risk.atk] - 降低攻击（正值表示降幅）
   * @param {number} [risk.def] - 降低防御（正值表示降幅）
   * @param {object} [risk.buffs] - 负面的 buff 变化
   * @param {boolean} [risk.isLethal=true] - 是否允许扣血到 0
   */
  applyRisk(risk = {}, isLethal = true) {
    if (risk.hp) {
      this.hp -= risk.hp;
    }
    if (risk.atk) {
      this.atk -= risk.atk;
    }
    if (risk.def) {
      this.def -= risk.def;
    }
    if (risk.buffs) {
      for (const [key, val] of Object.entries(risk.buffs)) {
        this.modifyBuff(key, -val); // 负向叠加
      }
    }

    this._clampStats();
    if (!isLethal) {
      // 非致死模式，最少留 1 HP
      this.hp = Math.max(this.hp, 1);
    }
    this._clampHp();
  }

  // ─────────────── 战斗相关 ───────────────

  /**
   * 模拟一次自动战斗回合
   * @param {object} enemy - 敌人对象 { hp, atk, def }
   * @returns {object} 战斗结果
   *   - playerDmg: 玩家对敌人造成的伤害
   *   - enemyDmg: 敌人对玩家造成的伤害
   *   - isCrit: 是否暴击
   *   - isDodged: 是否闪避
   *   - lifestealHealed: 吸血回复量
   *   - thornsDmg: 反伤量
   *   - enemyHpRemaining: 敌人剩余 HP
   *   - enemyDefeated: 是否击败
   */
  processCombatRound(enemy) {
    // ── 玩家攻击 ──
    const isCrit = Math.random() < this.buffs.critRate;
    const rawPlayerAtk = this.atk * (isCrit ? 2.0 : 1.0);
    const playerDmg = Math.max(1, Math.round(rawPlayerAtk - (enemy.def || 0) * 0.4));

    // ── 敌人攻击 ──
    const isDodged = Math.random() < this.buffs.dodge;
    const rawEnemyAtk = enemy.atk || 10;
    const enemyDmg = isDodged
      ? 0
      : Math.max(1, Math.round(rawEnemyAtk - this.def * 0.4));

    // ── 反伤 ──
    const thornsDmg = this.buffs.thorns > 0 && !isDodged
      ? Math.round(playerDmg * this.buffs.thorns)
      : 0;

    // ── 吸血 ──
    const lifestealHealed = this.buffs.lifesteal > 0
      ? Math.round(playerDmg * this.buffs.lifesteal)
      : 0;

    // ── 灼烧 ──
    const burnDmg = this.buffs.burn > 0
      ? Math.round(this.atk * this.buffs.burn)
      : 0;

    // ── 应用伤害 ──
    let enemyHpRemaining = (enemy.hp || 0) - playerDmg - burnDmg - thornsDmg;
    const enemyDefeated = enemyHpRemaining <= 0;

    this.hp -= enemyDmg;
    this.hp += lifestealHealed;
    this._clampHp();

    return {
      playerDmg,
      enemyDmg,
      isCrit,
      isDodged,
      lifestealHealed,
      thornsDmg,
      burnDmg,
      enemyHpRemaining: Math.max(0, enemyHpRemaining),
      enemyDefeated,
    };
  }

  /**
   * 完整自动战斗流程（直到一方倒下）
   * @param {object} enemy - 敌人对象
   * @param {number} [maxRounds=50] - 最大回合数防止死循环
   * @returns {object} 战斗总结
   *   - won: boolean
   *   - rounds: 战斗回合数
   *   - logs: 每回合结果数组
   *   - enemy: 击败后的敌人（含剩余HP=0）
   *   - playerHpRemaining: 玩家剩余 HP
   */
  autoBattle(enemy, maxRounds = 50) {
    const logs = [];
    let rounds = 0;
    let won = false;
    const battleEnemy = { ...enemy };

    while (rounds < maxRounds) {
      rounds++;
      const result = this.processCombatRound(battleEnemy);

      logs.push({
        round: rounds,
        ...result,
        playerHpAfter: this.hp,
      });

      if (result.enemyDefeated) {
        won = true;
        this.totalEnemiesDefeated += 1;
        break;
      }

      if (this.hp <= 0) {
        break;
      }

      // 用剩余 HP 更新敌人，继续下一轮
      battleEnemy.hp = result.enemyHpRemaining;
    }

    return {
      won,
      rounds,
      logs,
      enemy: battleEnemy,
      playerHpRemaining: this.hp,
    };
  }

  // ─────────────── 游戏状态检查 ───────────────

  /**
   * 检查游戏是否结束（HP 归零）
   * @returns {boolean}
   */
  checkGameOver() {
    if (this.hp <= 0) {
      this.isGameOver = true;
      this.isRunning = false;
      return true;
    }
    return false;
  }

  // ─────────────── 上下文导出（供 AI 模块使用） ───────────────

  /**
   * 返回精简后的游戏上下文快照，供 AIModule 使用
   * @returns {object}
   */
  getContext() {
    return {
      player: {
        hp: this.hp,
        maxHp: this.maxHp,
        atk: this.atk,
        def: this.def,
        skills: [...this.skills],
        buffs: { ...this.buffs },
      },
      floor: this.floor,
      eventsInFloor: this.eventsInFloor,
      maxEventsPerFloor: this.maxEventsPerFloor,
      difficulty: this.difficulty,
    };
  }

  // ─────────────── 序列化 / 调试 ───────────────

  /**
   * 导出当前状态的完整副本（用于存档或调试）
   */
  toJSON() {
    return {
      player: {
        hp: this.hp,
        maxHp: this.maxHp,
        atk: this.atk,
        def: this.def,
        skills: [...this.skills],
        buffs: { ...this.buffs },
      },
      floor: this.floor,
      eventsInFloor: this.eventsInFloor,
      maxEventsPerFloor: this.maxEventsPerFloor,
      isRunning: this.isRunning,
      isChoosing: this.isChoosing,
      isGameOver: this.isGameOver,
      difficulty: this.difficulty,
      totals: {
        floorsCleared: this.totalFloorsCleared,
        eventsResolved: this.totalEventsResolved,
        enemiesDefeated: this.totalEnemiesDefeated,
      },
    };
  }

  /**
   * 从存档恢复状态
   * @param {object} data - toJSON() 导出的对象
   */
  fromJSON(data) {
    if (!data) return;
    const p = data.player || {};
    this.hp = p.hp ?? 100;
    this.maxHp = p.maxHp ?? 100;
    this.atk = p.atk ?? 10;
    this.def = p.def ?? 5;
    this.skills = Array.isArray(p.skills) ? [...p.skills] : [];
    this.buffs = { ...this.buffs, ...(p.buffs || {}) };
    this.floor = data.floor ?? 1;
    this.eventsInFloor = data.eventsInFloor ?? 0;
    this.maxEventsPerFloor = data.maxEventsPerFloor ?? 5;
    this.isRunning = !!data.isRunning;
    this.isChoosing = !!data.isChoosing;
    this.isGameOver = !!data.isGameOver;
    this.difficulty = data.difficulty || 'normal';
    const t = data.totals || {};
    this.totalFloorsCleared = t.floorsCleared ?? 0;
    this.totalEventsResolved = t.eventsResolved ?? 0;
    this.totalEnemiesDefeated = t.enemiesDefeated ?? 0;
  }
}

// Node.js / 浏览器通用导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = GameState;
}

/**
 * UIBinding.js — 叙事分层 UI 绑定层（比赛冲奖版）
 * ================================================
 * 重构升级：
 * 1. 渲染顺序：WorldFlavor → Title → Intro → Hook → Choices → Log → HUD
 * 2. Choices 延迟出现（fade-in 动画）
 * 3. WorldFlavor 动态更新 + 腐化度驱动
 * 4. 打字机效果预留接口
 * 5. 不改变任何游戏逻辑
 * ================================================
 */

const UIBinding = (() => {
  const DOM = {};
  let _initialized = false;
  let _gameState = null;
  let _onChoiceResolve = null;

  // ── 腐蚀度对应 CSS class ──
  const CORRUPTION_CLASSES = ['', 'corrupted-1', 'corrupted-2', 'corrupted-3', 'corrupted-4'];

  // ── 初始化 ──
  function init(gameState, elements) {
    _gameState = gameState;

    function $(id) { return document.getElementById(id); }

    // 新 DOM 引用
    DOM.worldFlavorText = $('worldFlavorText');
    DOM.corruptionIndicator = $('corruptionIndicator');
    DOM.eventType = $('eventType');
    DOM.eventTitle = $('eventTitle');
    DOM.introText = $('introText');
    DOM.hookText = $('hookText');
    DOM.choicesPanel = $('choicesPanel');
    DOM.logArea = $('logArea');
    DOM.hpVal = $('hpVal');
    DOM.atkVal = $('atkVal');
    DOM.defVal = $('defVal');
    DOM.floorDisplay = $('floorDisplay');
    DOM.skillsDisplay = $('skillsDisplay');
    DOM.startBtn = $('startBtn');

    DOM.choiceBtns = [
      $('choice0'), $('choice1'), $('choice2'),
    ];

    // 奖励面板
    DOM.rewardPanel = $('rewardPanel');
    DOM.rewardChoices = $('rewardChoices');

    _initialized = true;
  }

  // ── WorldFlavor 动态更新 ──
        // ── Corruption 文字异常处理器 ──
  var _glitchInterval = null;

  function applyCorruptionTextEffects(level, textElementId) {
    var el = document.getElementById(textElementId);
    if (!el) return;

    // 清除之前的 glitch interval
    if (_glitchInterval) {
      clearInterval(_glitchInterval);
      _glitchInterval = null;
    }

    if (level >= 3) {
      // Level 3+: 随机替换部分字符为 █
      _glitchInterval = setInterval(function() {
        if (!el || !el.textContent) return;
        var text = el.textContent;
        if (text.length < 3) return;
        // 30% 概率替换 1-2 个字符
        if (Math.random() < 0.3) {
          var chars = text.split("");
          var replaceCount = 1 + Math.floor(Math.random() * Math.min(2, Math.floor(chars.length / 4)));
          for (var gi = 0; gi < replaceCount; gi++) {
            var pos = Math.floor(Math.random() * chars.length);
            if (chars[pos] !== " " && chars[pos] !== "█") {
              chars[pos] = "█";
            }
          }
          el.textContent = chars.join("");
          // 500ms 后恢复
          var restore = text;
          setTimeout(function() {
            if (el && el.textContent) el.textContent = restore;
          }, 500 + Math.random() * 800);
        }
      }, 3000 + Math.random() * 2000);
    }

    if (level >= 4) {
      // Level 4+: 额外的楼层闪烁——使用已有的 CSS 动画
      // 已经在 CSS 中通过 .floor-badge 动画实现
    }
  }

  function clearCorruptionEffects() {
    if (_glitchInterval) {
      clearInterval(_glitchInterval);
      _glitchInterval = null;
    }
  }

  function updateWorldStatusPanel(worldName, stabilityPct, corruptionLevel, stageName, memories, flavorText) {
    // 世界名称
    if (DOM.wsWorldName) DOM.wsWorldName.textContent = worldName || "—";

    // 稳定度进度条
    if (DOM.wsStabilityBar) {
      var pct = Math.max(0, Math.min(100, stabilityPct || 0));
      DOM.wsStabilityBar.innerHTML = "<span class=\"stability-bar-fill\" style=\"width:" + pct + "%;background:" + stabilityColor(pct) + "\"></span>";
    }
    if (DOM.wsStabilityPct) DOM.wsStabilityPct.textContent = (stabilityPct !== undefined ? stabilityPct + "%" : "—");

    // 腐化等级（Ⅰ～Ⅴ）
    if (DOM.wsCorruption) {
      var cLvl = Math.min(4, Math.max(0, corruptionLevel || 0));
      var roman = ["", "Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ"];
      DOM.wsCorruption.innerHTML = "<span class=\"ws-corruption-dot ws-corruption-" + cLvl + "\"></span>" + roman[cLvl];
      // 添加腐化指示点条（显示所有腐化级别进度）
      var dotBar = DOM.wsCorruption.querySelector(".corruption-indicator-bar");
      if (!dotBar) {
        dotBar = document.createElement("div");
        dotBar.className = "corruption-indicator-bar";
        DOM.wsCorruption.appendChild(dotBar);
      }
      dotBar.innerHTML = "";
      for (var di = 0; di <= 4; di++) {
        var d = document.createElement("span");
        d.className = "corruption-dot" + (di <= cLvl ? " active" : "");
        d.style.color = ["#4a9a5a","#8a9a3a","#c08a2a","#b05a2a","#c03030"][di];
        d.style.background = di <= cLvl ? ["#4a9a5a","#8a9a3a","#c08a2a","#b05a2a","#c03030"][di] : "transparent";
        d.style.border = "1px solid " + ["#4a9a5a","#8a9a3a","#c08a2a","#b05a2a","#c03030"][di];
        dotBar.appendChild(d);
      }
    }

    // 叙事阶段
    if (DOM.wsStage) DOM.wsStage.textContent = stageName || "探索";

    // 世界记忆（标志性事件）
    if (DOM.wsMemories && DOM.wsMemoriesRow) {
      if (memories && memories.length > 0) {
        var tags = "";
        for (var mi = 0; mi < memories.length; mi++) {
          tags += "<span class=\"ws-memory-tag\">" + memories[mi] + "</span>";
        }
        DOM.wsMemories.innerHTML = tags;
        DOM.wsMemoriesRow.style.display = "";
      } else {
        DOM.wsMemoriesRow.style.display = "none";
      }
    }

      // 氛围文本 + corruption 文字异常
    if (DOM.worldFlavorText) {
      DOM.worldFlavorText.textContent = flavorText || "世界在等待勇者的降临...";
      applyCorruptionTextEffects(corruptionLevel || 0, "worldFlavorText");
    }

    // 腐化等级驱动的 CSS 效果
    var body = document.body;
    var idx = Math.min(4, Math.max(0, corruptionLevel || 0));
    for (var i = 1; i <= 4; i++) {
      body.classList.remove(CORRUPTION_CLASSES[i]);
    }
    var cls = CORRUPTION_CLASSES[idx];
    if (cls) body.classList.add(cls);

    var container = document.getElementById("gameContent");
    if (container) {
      for (var i = 0; i <= 4; i++) {
        container.classList.remove("world-" + i);
      }
      container.classList.add("world-" + idx);
    }
  }

  // 简化的世界风味更新函数（只更新风味文本和腐化等级）
  function updateWorldFlavor(flavorText, corruptionLevel) {
    // 更新风味文本区域
    if (DOM.worldFlavorText) {
      DOM.worldFlavorText.textContent = flavorText || "";
      applyCorruptionTextEffects(corruptionLevel || 0, "worldFlavorText");
    }
    
    // 腐化等级驱动的 CSS 效果
    var body = document.body;
    var idx = Math.min(4, Math.max(0, corruptionLevel || 0));
    for (var i = 1; i <= 4; i++) {
      body.classList.remove(CORRUPTION_CLASSES[i]);
    }
    var cls = CORRUPTION_CLASSES[idx];
    if (cls) body.classList.add(cls);

    var container = document.getElementById("gameContent");
    if (container) {
      for (var i = 0; i <= 4; i++) {
        container.classList.remove("world-" + i);
      }
      container.classList.add("world-" + idx);
    }
  }

  function stabilityColor(pct) {
    if (pct >= 80) return "#4a9a5a";
    if (pct >= 60) return "#8a9a3a";
    if (pct >= 40) return "#c08a2a";
    if (pct >= 20) return "#b05a2a";
    return "#c03030";
  }

  // ── 渲染玩家 HUD ──
  function renderPlayer() {
    if (!_gameState) return;

    var gs = _gameState;
    if (DOM.hpVal) DOM.hpVal.textContent = gs.hp + ' / ' + gs.maxHp;
    if (DOM.atkVal) DOM.atkVal.textContent = gs.atk;
    if (DOM.defVal) DOM.defVal.textContent = gs.def;
    if (DOM.floorDisplay) DOM.floorDisplay.textContent = '第 ' + gs.floor + ' 关';

    if (DOM.skillsDisplay && gs.skills && gs.skills.length > 0) {
      DOM.skillsDisplay.textContent = '技能: ' + gs.skills.join(' · ');
    } else if (DOM.skillsDisplay) {
      DOM.skillsDisplay.textContent = '技能: 无';
    }
  }

  // ── 渲染叙事事件（分层渲染）──
  function renderEvent(eventData) {
    if (!eventData) return;

    // 1. WorldFlavor
    var wf = eventData.worldFlavor || '';
    var corruption = eventData.corruptionLevel || 0;
    updateWorldFlavor(wf, corruption);

    // 2. 事件类型
    if (DOM.eventType) {
      var typeLabel = '';
      if (eventData.type === 'battle') typeLabel = '⚔ 战斗';
      else if (eventData.theme) typeLabel = '✦ ' + eventData.theme;
      else typeLabel = '· 事件 ·';
      DOM.eventType.innerHTML = '<span class="type-line"></span>' + typeLabel;
    }

    // 3. 标题
    if (DOM.eventTitle) DOM.eventTitle.textContent = eventData.title || '';

    // 4. Intro 叙事
    var intro = eventData.intro || eventData.description || '';
    if (DOM.introText) DOM.introText.textContent = intro;

    // 5. Hook 紧张点
    if (DOM.hookText) {
      if (eventData.hook) {
        DOM.hookText.textContent = eventData.hook;
        DOM.hookText.style.display = 'block';
      } else {
        DOM.hookText.style.display = 'none';
      }
    }

    // 隐藏奖励面板
    if (DOM.rewardPanel) DOM.rewardPanel.classList.remove('show');
  }

  // ── 渲染选项（带延迟出现）──
  function renderChoices(choices, onClick) {
    if (!DOM.choicesPanel) return;

    if (!choices || choices.length === 0) {
      DOM.choiceBtns.forEach(function(b) { b.style.display = 'none'; });
      DOM.choicesPanel.classList.remove('fade-in');
      _onChoiceResolve = null;
      return;
    }

    // 延迟出现：先清除，再 fade-in
    DOM.choicesPanel.classList.remove('fade-in');

    DOM.choiceBtns.forEach(function(btn, i) {
      var c = choices[i];
      if (c) {
        btn.style.display = 'flex';
        var textWrapper = btn.querySelector('.choice-text-wrapper');
        var textEl = btn.querySelector('.choice-text');
        var previewEl = btn.querySelector('.choice-preview');
        if (textEl) textEl.textContent = c.text || '做出选择';
        if (previewEl) previewEl.textContent = c.preview || '';
        if (textWrapper) {
          // 确保 preview 在 wrapper 中
          if (previewEl && !textWrapper.contains(previewEl)) {
            textWrapper.appendChild(previewEl);
          }
        }
        btn.disabled = false;

        // 清除旧监听，添加新监听
        var newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        DOM.choiceBtns[i] = newBtn;

        newBtn.addEventListener('click', function() {
          if (typeof onClick === 'function') {
            onClick(i, c);
          }
          if (typeof _onChoiceResolve === 'function') {
            var resolve = _onChoiceResolve;
            _onChoiceResolve = null;
            resolve({ index: i, choice: c });
          }
        });
      } else {
        btn.style.display = 'none';
      }
    });

    // 延迟触发 fade-in（给予 100ms 让 DOM 更新）
    setTimeout(function() {
      DOM.choicesPanel.classList.add('fade-in');
    }, 100);
  }

  function disableChoices() {
    DOM.choiceBtns.forEach(function(b) { b.disabled = true; });
    DOM.choicesPanel.classList.remove('fade-in');
  }

  function enableChoices() {
    // 不直接启用——由 renderChoices 重新创建
  }

  // ── 日志系统（带战斗日志分类）──
  function addLog(text, type) {
    if (!DOM.logArea) return;

    var entry = document.createElement('div');
    entry.className = 'log-entry';
    if (type) entry.classList.add('log-' + type);

    var timeSpan = document.createElement('span');
    timeSpan.className = 'log-time';
    var now = new Date();
    var t = String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');
    timeSpan.textContent = '[' + t + ']';

    var textSpan = document.createElement('span');
    textSpan.textContent = text;

    entry.appendChild(timeSpan);
    entry.appendChild(textSpan);
    DOM.logArea.appendChild(entry);

    // 自动滚动到底部
    DOM.logArea.scrollTop = DOM.logArea.scrollHeight;
  }

  function clearLog() {
    if (DOM.logArea) DOM.logArea.innerHTML = '';
  }

  // ── 战斗日志批量添加（战斗叙事）──
  function addBattleLog(battleLogArray) {
    if (!battleLogArray || !battleLogArray.length) return;
    battleLogArray.forEach(function(line) {
      // 判断日志类型
      var type = 'narrative';
      if (line.indexOf('命中') >= 0 || line.indexOf('受伤') >= 0 || line.indexOf('造成') >= 0) {
        type = 'combat';
      } else if (line.indexOf('胜利') >= 0 || line.indexOf('击败') >= 0) {
        type = 'result';
      } else if (line.indexOf('玩家') >= 0 || line.indexOf('你') >= 0) {
        type = 'player';
      } else if (line.indexOf('敌人') >= 0) {
        type = 'enemy';
      }
      addLog(line, type);
    });
  }

  // ── 处理战斗选择 ──
    function processBattleChoice(index, choice, enemy, gs, options, onAftermath) {
    addLog('⚔ 战斗选择: ' + choice.text, 'combat');
    
    // 执行战斗
    var battleResult = CombatSystem.simulateCombat({
      hp: gs.hp,
      atk: gs.atk,
      def: gs.def,
      maxHp: gs.maxHp,
      critRate: gs.buffs ? gs.buffs.critRate || 0 : 0,
      lifesteal: gs.buffs ? gs.buffs.lifesteal || 0 : 0,
      thorns: gs.buffs ? gs.buffs.thorns || 0 : 0,
    }, enemy, options || {});
    
    // 更新玩家HP
    gs.hp = battleResult.finalHp;
    gs._clampHp();
    
    // 调用回调
    if (typeof onAftermath === "function") onAftermath(battleResult);
    
    renderPlayer();
    return battleResult;
  }

  function processAdventureChoice(index, choice, gs, onAftermath) {
    if (choice.reward) gs.applyReward(choice.reward);
    if (choice.risk && Object.values(choice.risk).some(function(v) { return v > 0; })) {
      gs.applyRisk(choice.risk);
    }

    var rewardChanges = [];
    if (choice.reward) {
      for (var k in choice.reward) {
        if (choice.reward.hasOwnProperty(k) && choice.reward[k] > 0) {
          rewardChanges.push({ key: k, value: choice.reward[k] });
        }
      }
    }
    var riskChanges = [];
    if (choice.risk) {
      for (var k in choice.risk) {
        if (choice.risk.hasOwnProperty(k) && choice.risk[k] > 0) {
          riskChanges.push({ key: k, value: choice.risk[k] });
        }
      }
    }

    var rewardLines = [];
    var riskLines = [];

    if (rewardChanges.length > 0 && choice.rewardNarration) {
      rewardLines = buildOutcomePresentation(choice.rewardNarration, rewardChanges, true);
    } else if (rewardChanges.length > 0) {
      var defaultNarrations = {
        hp: "你闭上眼睛，感受生命之泉在体内涌动。",
        atk: "你紧握武器，感受到它在回应你的意志。",
        def: "一层无形的护盾在你周身凝聚形成。",
        maxHp: "你的心脏猛地一沉，然后开始以更强的节律跳动。",
      };
      var defaultNar = defaultNarrations[rewardChanges[0].key] || "一股力量涌入了你的体内。";
      rewardLines = buildOutcomePresentation(defaultNar, rewardChanges, true);
    }

    if (riskChanges.length > 0 && choice.riskNarration) {
      riskLines = buildOutcomePresentation(choice.riskNarration, riskChanges, false);
    } else if (riskChanges.length > 0) {
      var defaultRiskNarrations = {
        hp: "黑暗的能量撕咬着你的肉体。",
        atk: "你的肌肉在一瞬间失去了力量。",
        def: "护甲上传来裂开的声音。",
      };
      var defRiskNar = defaultRiskNarrations[riskChanges[0].key] || "代价比你预想的更沉重。";
      riskLines = buildOutcomePresentation(defRiskNar, riskChanges, false);
    }

    var allLines = rewardLines.concat(riskLines);

    for (var li = 0; li < allLines.length; li++) {
      var typeClass = (li < allLines.length - 1) ? "narrative" : "result";
      addLog(allLines[li], typeClass);
    }

    gs.checkGameOver();
    renderPlayer();

    if (typeof onAftermath === "function") onAftermath();
    return {
      rewardApplied: rewardChanges.length > 0,
      riskApplied: riskChanges.length > 0,
      outcomeLines: allLines,
    };
  }

function waitForChoice(eventData, timeoutMs) {
    return new Promise(function(resolve, reject) {
      renderEvent(eventData);

      renderChoices(eventData.choices, function(index, choice) {
        _onChoiceResolve = null;
        disableChoices();

        addLog('→ 选择了「' + choice.text + '」', 'player');

        if (eventData.type === 'battle') {
          addLog('⚔ ' + (choice.rewardNarration || '进入战斗！'), 'combat');
        } else {
          addLog('✦ ' + (choice.rewardNarration || '做出了选择。'), 'narrative');
        }

        resolve({ index: index, choice: choice, eventData: eventData });
      });

      if (timeoutMs > 0) {
        setTimeout(function() {
          if (_onChoiceResolve) {
            _onChoiceResolve = null;
            reject(new Error('选择超时'));
          }
        }, timeoutMs);
      }
    });
  }

  // ── 奖励选择界面 ──
  function showSkillSelection(skills, title, description) {
    return new Promise(function(resolve) {
      if (DOM.eventType) DOM.eventType.innerHTML = '<span class="type-line"></span>✦ 构筑';
      if (DOM.eventTitle) DOM.eventTitle.textContent = title || '选择技能';
      if (DOM.introText) DOM.introText.textContent = description || '';
      if (DOM.hookText) DOM.hookText.style.display = 'none';
      updateWorldFlavor('力量在你面前凝聚成三种形态……', 0);
      disableChoices();

      // 显示奖励面板
      var panel = DOM.rewardPanel;
      var container = DOM.rewardChoices;
      if (!panel || !container) return;

      container.innerHTML = '';
      panel.classList.add('show');

      skills.forEach(function(s, i) {
        var div = document.createElement('div');
        div.className = 'reward-choice';
        div.innerHTML = '<div class="reward-name">' + s.name + '</div><div class="reward-desc">' + s.desc + '</div>';
        div.addEventListener('click', function() {
          panel.classList.remove('show');
          addLog('✨ 获得: ' + s.name, 'result');
          resolve(s);
        });
        container.appendChild(div);
      });
    });
  }

  // ── 开始按钮 ──
  function onStart(callback) {
    if (DOM.startBtn) {
      DOM.startBtn.addEventListener('click', callback);
    }
  }

  // ── 消息显示 ──
  function showMessage(title, description, type) {
    if (DOM.eventType) DOM.eventType.innerHTML = '<span class="type-line"></span>' + (type || '· 消息 ·');
    if (DOM.eventTitle) DOM.eventTitle.textContent = title || '';
    if (DOM.introText) DOM.introText.textContent = description || '';
    if (DOM.hookText) DOM.hookText.style.display = 'none';
    disableChoices();
    if (DOM.rewardPanel) DOM.rewardPanel.classList.remove('show');
  }

  function showGameOver(floor) {
    showMessage('💀 陨落', '你的冒险在第 ' + floor + ' 关画上了句号。\n点击「开始冒险」重新挑战。', '· 终局 ·');
    renderChoices(null);
    addLog('💀 游戏结束 — 在第 ' + floor + ' 关陨落', 'result');
  }

  function showFloorClear(floor) {
    showMessage('🎉 过关！', '成功通过了第 ' + floor + ' 关！准备进入下一关……', '· 胜利 ·');
    addLog('🎉 通过第 ' + floor + ' 关！', 'result');
  }

    // ── STEP 6: 打字机效果 ──

  /**
   * 打字机效果：逐字显示文本到指定元素
   * @param {string} elementId - DOM 元素 ID
   * @param {string} text - 要显示的文本
   * @param {number} speed - 每字间隔(ms)
   * @returns {Promise} 完成后 resolve
   */
  function typewriter(elementId, text, speed) {
    return new Promise(function(resolve) {
      var el = document.getElementById(elementId);
      if (!el) { resolve(); return; }
      speed = speed || 30;
      el.textContent = '';
      var idx = 0;
      function tick() {
        if (idx >= text.length) { resolve(); return; }
        el.textContent += text[idx];
        idx++;
        setTimeout(tick, speed);
      }
      tick();
    });
  }

  /**
   * 打字机效果：逐字追加文本到指定元素（保留已有内容）
   */
  function typewriterAppend(elementId, text, speed) {
    return new Promise(function(resolve) {
      var el = document.getElementById(elementId);
      if (!el) { resolve(); return; }
      speed = speed || 25;
      var idx = 0;
      function tick() {
        if (idx >= text.length) { resolve(); return; }
        el.textContent += text[idx];
        idx++;
        setTimeout(tick, speed);
      }
      tick();
    });
  }

  /**
   * 演示模式：高亮当前阶段 UI
   * 给指定元素添加闪烁边框效果
   */
  function highlightStage(elementId) {
    // 清除全部高亮
    document.querySelectorAll('.demo-highlight').forEach(function(el) {
      el.classList.remove('demo-highlight');
    });
    var el = document.getElementById(elementId);
    if (el) el.classList.add('demo-highlight');
  }

  /**
   * 演示模式：清除全部高亮
   */
  function clearHighlight() {
    document.querySelectorAll('.demo-highlight').forEach(function(el) {
      el.classList.remove('demo-highlight');
    });
  }

    // ── 设置 GameState 引用（startGame 时调用）──
  function setGameState(gs) {
    _gameState = gs;
  }

    // ── STEP 8: 事件结果动画化（三段式：画面→情绪→数值）──
  function buildOutcomePresentation(narration, statChanges, isPositive) {
    var lines = [];
    if (narration) lines.push(narration);
    var effectLine = "";
    if (statChanges && statChanges.length > 0) {
      var hasHp = false, hasAtk = false, hasDef = false;
      statChanges.forEach(function(s) {
        if (s.key === "hp") hasHp = true;
        else if (s.key === "atk") hasAtk = true;
        else if (s.key === "def") hasDef = true;
      });
      if (hasHp && hasAtk) effectLine = isPositive ? "身体涌起一股温热的力量…" : "一阵刺痛贯穿全身…";
      else if (hasHp) effectLine = isPositive ? "一股暖流自胸口扩散开来…" : "体内传来撕裂般的剧痛…";
      else if (hasAtk) effectLine = isPositive ? "力量正在觉醒…" : "你感到自己的力量在流失…";
      else if (hasDef) effectLine = isPositive ? "皮肤上浮现出淡淡的金属光泽…" : "护甲上出现了细微的裂痕…";
      if (effectLine) lines.push(effectLine);
    }
    if (statChanges && statChanges.length > 0) {
      var numParts = statChanges.map(function(s) {
        var prefix = isPositive ? "+" : "-";
        var label = { hp: "HP", atk: "ATK", def: "DEF", maxHp: "MaxHP" }[s.key] || s.key;
        return label + " " + prefix + Math.abs(s.value);
      });
      lines.push("— " + numParts.join(" · ") + " —");
    }
    return lines;
  }

    // ── STEP 9: 战斗日志逐行动画 ──

  /**
   * 逐行显示战斗日志（每行 0.4s 延迟）
   * @param {string[]} lines - 战斗日志行数组
   * @param {number} delayMs - 每行间隔(ms)，默认 400
   * @returns {Promise} 全部显示完后 resolve
   */
  function addBattleLogAnimated(lines, delayMs) {
    if (!lines || lines.length === 0) return Promise.resolve();
    delayMs = delayMs || 400;

    return new Promise(function(resolve) {
      var idx = 0;
      function showNext() {
        if (idx >= lines.length) { resolve(); return; }
        var line = lines[idx];
        // 给行添加视觉标签：[镜头]、[命中]、[反馈]、[结果]
        var type = "combat";
        if (idx % 4 === 0) type = "narrative";      // 镜头描述
        else if (idx % 4 === 1) type = "player";     // 命中
        else if (idx % 4 === 2) type = "combat";     // 反馈
        else if (idx % 4 === 3) type = "result";     // 数值结果
        // 检查是否是最后一行数值
        if (line.indexOf("点伤害") >= 0 || line.indexOf("HP") >= 0) type = "result";
        if (line.indexOf("击败") >= 0 || line.indexOf("失败") >= 0 || line.indexOf("胜利") >= 0) type = "result";

        var prefix = "";
        if (type === "narrative") prefix = "🎬 ";
        else if (type === "player") prefix = "⚔ ";
        else if (type === "combat") prefix = "💥 ";
        else if (type === "result") prefix = "📊 ";

        addLog(prefix + line, type);
        idx++;
        setTimeout(showNext, delayMs);
      }
      showNext();
    });
  }

  // ── 公共接口 ──
  
  function setWorldState(degradationState) {
    if (!degradationState) return;
    updateWorldFlavor(degradationState.worldFlavor, degradationState.corruptionLevel);
    if (DOM.eventType) {
      var toneIcon = {
        "stable": "", "aberration": "●", "despair": "●★", 
        "madness": "☆★", "timeline_corruption": "☆✿"
      };
      var prefix = toneIcon[degradationState.narrativeTone] || "";
      DOM.eventType.innerHTML = '<span class="type-line"></span>' + prefix + " " + (degradationState.narrativeTone || "探索") + " · 第" + (degradationState.floor || "?") + "层";
    }
  }

return {
    init: init,
    renderPlayer: renderPlayer,
    renderEvent: renderEvent,
    renderChoices: renderChoices,
    disableChoices: disableChoices,
    enableChoices: enableChoices,
    addLog: addLog,
    addBattleLog: addBattleLog,
    clearLog: clearLog,
    processAdventureChoice: processAdventureChoice,
    processBattleChoice: processBattleChoice,
    waitForChoice: waitForChoice,
    showSkillSelection: showSkillSelection,
    addBattleLogAnimated: addBattleLogAnimated,
    onStart: onStart,
    showMessage: showMessage,
    showGameOver: showGameOver,
    showFloorClear: showFloorClear,
    updateWorldFlavor: updateWorldStatusPanel,
    setWorldState: setWorldState,
    setGameState: setGameState,
    typewriter: typewriter,
    buildOutcomePresentation: buildOutcomePresentation,
    typewriterAppend: typewriterAppend,
    highlightStage: highlightStage,
    clearHighlight: clearHighlight,
    clearCorruptionEffects: clearCorruptionEffects,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = UIBinding;
}
﻿/**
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
  async function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {
    var mode = localStorage.getItem('roguelike_setup_mode') || 'template';
    if (mode === 'free_ai' && typeof getRandomAIEvent === 'function') {
      var _evt = getRandomAIEvent(floor, difficulty);
      if (_evt) { _evt._aiGenerated = true; return scaleEvent(_evt, difficulty, floor, dynamicAdj); }
    }
    if (mode === 'api' && typeof AIModule !== 'undefined' && !AIModule.useMock()) {
      try {
        var _ctx = { player: player || {} };
        if (player && player.skills) _ctx.player.skills = player.skills;
        var _aiEvt = await AIModule.generateEvent(_ctx, difficulty, floor);
        if (_aiEvt && _aiEvt.choices && _aiEvt.choices.length > 0) { _aiEvt._aiGenerated = true; return _aiEvt; }
      } catch(e) {}
    }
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
﻿/**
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
﻿/**
 * PlayerProfile.js — 玩家行为数据模型
 * ================================================
 * 存储并追踪玩家行为数据，用于 DriveDynamicContent 驱动游戏内容。
 * - 每次游戏结束后自动更新
 * - 使用 localStorage 持久化
 * - 提供 ProfileBuilder 用于生成内容配置
 * ================================================
 */

const PlayerProfile = (() => {
  // ── 默认 Profile ──
  const DEFAULT_PROFILE = {
    playTime: 0,              // 总游戏时间（秒）
    totalRuns: 0,             // 总游戏次数
    winRate: 0,               // 胜率
    preferredRisk: 0.5,       // 偏好风险 (0-1, 基于选项历史)
    avgFloorReached: 1,       // 平均到达关卡数
    mostUsedStyle: 'balanced', // aggressive / balanced / defensive
    deathCauses: [],           // 死亡原因标签数组
    difficultySelected: 'normal',
    // 内部追踪
    _runs: [],                // 最近 20 局记录
    _choiceHistory: [],       // 最近 100 次选择记录
  };

  const STORAGE_KEY = 'roguelike_player_profile';

  // ── 加载 / 保存 ──
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        return { ...DEFAULT_PROFILE, ...data };
      }
    } catch (_) { /* ignore */ }
    return { ...DEFAULT_PROFILE };
  }

  function save(profile) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch (_) { /* ignore */ }
  }

  // ── 行为更新 ──

  /**
   * 记录一次选择
   * @param {object} choice - { riskLevel: 1-5, type: 'adventure'|'battle', hpDelta: number }
   */
  function recordChoice(profile, choice) {
    if (!profile._choiceHistory) profile._choiceHistory = [];
    profile._choiceHistory.push({
      ...choice,
      timestamp: Date.now(),
    });
    // 保持最近 100 条
    if (profile._choiceHistory.length > 100) {
      profile._choiceHistory = profile._choiceHistory.slice(-100);
    }
    // 更新 preferredRisk（基于近 20 次选择的平均 riskLevel）
    const recent = profile._choiceHistory.slice(-20);
    const avgRisk = recent.reduce((s, c) => s + (c.riskLevel || 3), 0) / recent.length;
    profile.preferredRisk = Math.round((avgRisk / 5) * 100) / 100;
    save(profile);
  }

  /**
   * 记录一次完整的游戏结果
   * @param {object} runResult
   *   - victory: boolean
   *   - floor: number
   *   - difficulty: string
   *   - deathCause: string (可选)
   *   - playTime: number (秒)
   *   - eventsCount: number
   *   - enemiesDefeated: number
   */
  function recordRun(profile, runResult) {
    profile.totalRuns++;
    profile.playTime += runResult.playTime || 0;
    if (runResult.victory) {
      profile.winRate =
        ((profile.winRate * (profile.totalRuns - 1)) + 1) / profile.totalRuns;
    } else {
      profile.winRate =
        (profile.winRate * (profile.totalRuns - 1)) / profile.totalRuns;
    }
    profile.avgFloorReached =
      ((profile.avgFloorReached * (profile.totalRuns - 1)) + runResult.floor) / profile.totalRuns;

    if (runResult.deathCause) {
      if (!profile.deathCauses) profile.deathCauses = [];
      profile.deathCauses.push(runResult.deathCause);
      // 保持最近 20 条
      if (profile.deathCauses.length > 20) profile.deathCauses = profile.deathCauses.slice(-20);
    }

    if (runResult.difficulty) profile.difficultySelected = runResult.difficulty;

    // 更新 mostUsedStyle（基于近 5 局的策略偏好）
    if (!profile._runs) profile._runs = [];
    profile._runs.push({
      ...runResult,
      timestamp: Date.now(),
    });
    if (profile._runs.length > 20) profile._runs = profile._runs.slice(-20);

    // 分析近 5 局策略
    const recentRuns = profile._runs.slice(-5);
    if (recentRuns.length >= 3) {
      const styleCounts = { aggressive: 0, balanced: 0, defensive: 0 };
      for (const r of recentRuns) {
        if (r.playStyle) styleCounts[r.playStyle] = (styleCounts[r.playStyle] || 0) + 1;
      }
      const maxStyle = Object.entries(styleCounts).sort((a, b) => b[1] - a[1])[0];
      if (maxStyle && maxStyle[1] > 0) profile.mostUsedStyle = maxStyle[0];
    }

    save(profile);
  }

  /**
   * 获取用于内容生成器的上下文快照
   */
  function getContext(profile) {
    // 计算最近的死亡原因分布
    const deathMap = {};
    if (profile.deathCauses) {
      for (const d of profile.deathCauses) {
        deathMap[d] = (deathMap[d] || 0) + 1;
      }
    }
    const topDeaths = Object.entries(deathMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(e => e[0]);

    return {
      playTime: profile.playTime,
      totalRuns: profile.totalRuns,
      winRate: Math.round(profile.winRate * 100) / 100,
      preferredRisk: profile.preferredRisk,
      avgFloorReached: Math.round(profile.avgFloorReached * 10) / 10,
      mostUsedStyle: profile.mostUsedStyle || 'balanced',
      deathCauses: topDeaths,
      difficultySelected: profile.difficultySelected || 'normal',
    };
  }

  /**
   * 重置 Profile
   */
  function reset() {
    const fresh = { ...DEFAULT_PROFILE };
    save(fresh);
    return fresh;
  }

  // ── 公共接口 ──
  return {
    load,
    save,
    recordChoice,
    recordRun,
    getContext,
    reset,
    DEFAULT_PROFILE,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PlayerProfile;
}

﻿/**
 * SeedGenerator.js — 叙事种子生成器
 * ================================================
 * 基于 playerId + date + difficulty + runIndex 生成唯一种子。
 * 同一种子 → 同一世界框架（可复现）
 * ================================================
 */
const SeedGenerator = (() => {
  /**
   * 简单的字符串哈希（生成 32 位数字）
   */
  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h = ((h << 5) - h) + c;
      h = h & h; // convert to 32bit int
    }
    return Math.abs(h);
  }

  /**
   * 生成种子
   * @param {object} options
   * @param {string} [options.playerId] - 玩家标识（默认从 localStorage 读）
   * @param {string} options.difficulty - 当前难度
   * @param {number} options.runIndex - 第几次游戏
   * @param {string} [options.date] - 日期（默认今天）
   * @returns {number} 种子值
   */
  function generate(options = {}) {
    let playerId = options.playerId;
    if (!playerId) {
      // 从 localStorage 读取或生成一个固定的
      playerId = localStorage.getItem('roguelike_player_id');
      if (!playerId) {
        playerId = 'player_' + Math.random().toString(36).substring(2, 8);
        localStorage.setItem('roguelike_player_id', playerId);
      }
    }
    const difficulty = options.difficulty || 'normal';
    const runIndex = options.runIndex || 0;
    const date = options.date || new Date().toISOString().split('T')[0];

    const raw = `${playerId}|${date}|${difficulty}|${runIndex}`;
    return hash(raw);
  }

  /**
   * 生成 8 字符的种子 ID（可读版本）
   */
  function generateSeedId(options = {}) {
    return generate(options).toString(16).substring(0, 8).padStart(8, '0');
  }

  return { generate, generateSeedId, hash };
})();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SeedGenerator;
}

﻿/**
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

﻿/**
 * WorldDegradationModel.js
 */
const WorldDegradationModel = (() => {
  const CORRUPTION_STAGES = [
    { tone: "稳定", stage: "探索", corruptionLevel: 0, corruptionIcon: "", description: "世界是可知的。", flavorSuffix: [] },
    { tone: "诡异", stage: "异变", corruptionLevel: 1, corruptionIcon: "◇", description: "世界开始出现异常。", flavorSuffix: [] },
    { tone: "崩坏", stage: "崩坏", corruptionLevel: 2, corruptionIcon: "◇★", description: "现实不再可靠。", flavorSuffix: [] },
    { tone: "疯狂", stage: "不可理解", corruptionLevel: 3, corruptionIcon: "☆★", description: "世界的底层逻辑正在暴露。", flavorSuffix: [] },
    { tone: "时间错乱", stage: "时间错乱", corruptionLevel: 4, corruptionIcon: "☆✦", description: "世界不再可信。", flavorSuffix: [] },
  ];
  function calculate(floor, pt, dc) { return Math.min(4, Math.floor(floor/3) + Math.min(1,Math.floor(dc/5)) + Math.min(1,Math.floor(pt/600))); }
  function generateWorldFlavor(floor, dc, wn) { var cl=calculate(floor,0,dc); var s=CORRUPTION_STAGES[cl]||CORRUPTION_STAGES[0]; return getBaseFlavor(floor,wn) + (s.flavorSuffix.length>0 ? " " + s.flavorSuffix[Math.floor(Math.random()*s.flavorSuffix.length)] : ""); }
  function getBaseFlavor(floor, wn) { var t="exploration"; if(floor>=12) t="timeline_corruption"; else if(floor>=8) t="madness"; else if(floor>=4) t="aberration"; var p=WORLD_FLAVOR_POOLS[t]||WORLD_FLAVOR_POOLS.exploration; return p[Math.floor(Math.random()*p.length)]; }
  function getWorldState(floor, pt, dc) { var cl=calculate(floor,pt,dc); var s=CORRUPTION_STAGES[cl]||CORRUPTION_STAGES[0]; return { worldFlavor: generateWorldFlavor(floor,dc,""), corruptionLevel: cl, narrativeTone: s.tone, worldEvolution: {stage:s.stage,descriptionShift:s.description}, corruptionIcon: s.corruptionIcon }; }
  var WORLD_FLAVOR_POOLS = {
    exploration: [
      "古老石路覆盖着青苔，脚步在石板上回响。",
      "小路消失在薄雾中，尽头隐约有灯光闪烁。",
      "风穿过树梢，带来远方篝火的气息。",
      "溪水在石缝间流淌，声音清脆而孤独。",
      "遗弃的营地里，篝火余烬仍有温度。",
    ],
    aberration: [
      "墙壁上的苔藓正以肉眼可见的速度变成暗紫色。",
      "天空泛着病态的绿色，云层像血管一样蔓延。",
      "你脚下的土地在呼吸——一涨一缩，就像某种巨物的肺部。",
      "树木的枝条指向同一个方向，像是被什么东西牵引。",
      "空气中有细碎的、不属于这个世界的嗡鸣声。",
    ],
    despair: [
      "黑暗在无孔不入地蔓延，连火把的光都开始退缩。",
      "物体在发光——但没有影子，仿佛照亮它们的是另一个世界的光源。",
      "脚步声在空荡的走廊里回荡，但回声比你的脚步慢了半拍。",
      "墙上的裂缝中渗出黑色的液体，它在沿着墙根向你爬来。",
      "你闻到空气中有一股甜腻的腐烂味道，但周围没有任何尸体。",
    ],
    madness: [
      "树根从天空往地里生长，重力在这里失去了方向。",
      "重力在这个区域发生了倾斜——你不得不倾斜身体才能保持直立。",
      "你看到自己的影子在独立行动，它走到墙角消失了。",
      "石头在低声重复你刚才说过的话，但语序是颠倒的。",
      "空气中的尘埃组成了你无法理解的符号，然后突然散开——像是被你看到了不该看的东西。",
    ],
    timeline_corruption: [
      "因果关系在这里不再成立。原因和结果可以相互颠倒。",
      "文字在页面上蠕动，拒绝被阅读。",
      "你看到几分钟前的自己从前方走来，你们对视了一眼，然后擦肩而过。",
      "时间像一张被揉皱的纸，有些地方折叠在了一起。",
      "这个世界的语言正在退化——你发现自己开始用同一种语法思考所有事物。",
      "墙壁上的影子在倒流，光线从缝隙中流向光源。",
    ],
  };
  return { calculate, generateWorldFlavor, getWorldState, getBaseFlavor };
})();
if(typeof module!=="undefined"&&module.exports){module.exports=WorldDegradationModel;}

﻿/**
 * DynamicDifficulty.js — 动态难度演化系统
 * ================================================
 * 实时根据玩家状态调整难度——难度是"会呼吸的系统"。
 *
 * 核心逻辑：
 *   玩家越强 → 系统越压制
 *   玩家保守 → 系统诱导风险
 *   玩家激进 → 系统提高惩罚
 * ================================================
 */
const DynamicDifficulty = (() => {
  // ── 状态追踪 ──
  let _state = {
    floor: 1,
    playerHP: 100,
    maxHP: 100,
    winStreak: 0,         // 连续过关次数
    deathRisk: 0,         // 当前死亡风险 (0-1)
    recentChoices: [],    // 最近选择模式（"greedy" | "safe" | "balanced"）
    _lastDecision: null,  // 上次难度调节结果缓存
  };

  /**
   * 重置状态（开始新游戏时调用）
   */
  function reset() {
    _state = {
      floor: 1,
      playerHP: 100,
      maxHP: 100,
      winStreak: 0,
      deathRisk: 0,
      recentChoices: [],
      _lastDecision: null,
    };
  }

  /**
   * 更新当前状态
   * @param {object} gs - GameState 实例
   */
  function update(gs) {
    if (!gs) return;
    _state.floor = gs.floor || 1;
    _state.playerHP = gs.hp || 0;
    _state.maxHP = gs.maxHP || 100;
    _state.deathRisk = gs.maxHP > 0 ? 1 - (gs.hp / gs.maxHP) : 0;

    // winStreak 从外部设置
  }

  /**
   * 记录一次选择的风险模式
   * @param {object} choiceData - { riskLevel: 1-5 }
   */
  function recordChoice(choiceData) {
    const rl = choiceData?.riskLevel || 3;
    let mode = 'balanced';
    if (rl >= 4) mode = 'greedy';
    else if (rl <= 2) mode = 'safe';

    _state.recentChoices.push(mode);
    if (_state.recentChoices.length > 10) {
      _state.recentChoices = _state.recentChoices.slice(-10);
    }
  }

  /**
   * 增加连胜计数
   */
  function addWinStreak() {
    _state.winStreak++;
  }

  // ── 核心：实时难度决策 ──

  /**
   * 计算当前的难度调整参数（纯算法版）
   * @param {object} [override] - 可选覆盖状态
   * @returns {object} difficultyAdjustment
   */
  function calculate(override) {
    const s = { ..._state, ...(override || {}) };

    // ── 基础压力计算 ──
    const hpRatio = s.maxHP > 0 ? s.playerHP / s.maxHP : 0.5;
    const floorPressure = Math.min(1, (s.floor - 1) * 0.08); // 每关 +8%
    const streakPressure = Math.min(0.5, s.winStreak * 0.08); // 连胜 +8%/次

    // ── 根据血量调整 ──
    // 血量高 → 压制；血量低 → 降低难度
    const hpFactor = hpRatio > 0.7
      ? 0.3 + (hpRatio - 0.7) * 2   // 70%血以上，逐步压制
      : (hpRatio / 0.7) * -0.3 + 0.3; // 70%血以下，逐步放松

    // ── 根据风险偏好调整 ──
    let riskFactor = 0;
    if (s.recentChoices.length >= 3) {
      const greedyCount = s.recentChoices.filter(c => c === 'greedy').length;
      const safeCount = s.recentChoices.filter(c => c === 'safe').length;
      const greedyRatio = greedyCount / s.recentChoices.length;
      const safeRatio = safeCount / s.recentChoices.length;

      // 越贪婪 → 惩罚越大
      if (greedyRatio > 0.5) riskFactor = 0.2 + (greedyRatio - 0.5) * 0.8;
      // 越保守 → 诱导风险（增加高风险事件概率）
      if (safeRatio > 0.5) riskFactor = -0.1 - (safeRatio - 0.5) * 0.4;
    }

    // ── 综合倍率计算 ──
    const baseMult = 1.0 + floorPressure + streakPressure;
    const totalMult = baseMult + hpFactor + riskFactor;

    // clamp to [0.5, 3.0]
    const finalMult = Math.max(0.5, Math.min(3.0, totalMult));

    // ── 生成具体参数 ──
    const hpMult = finalMult;
    const atkMult = finalMult * 0.9 + 0.1;
    const aiAggression = clamp(
      0.3 + floorPressure * 0.3 + (hpRatio > 0.7 ? 0.2 : -0.1) + (s.winStreak > 2 ? 0.15 : 0)
    );
    const rewardMult = clamp(
      finalMult > 1.5 ? 1.8 - (finalMult - 1.5) * 0.5 : 1.0 + (finalMult - 0.5) * 0.3
    );
    const rareChance = clamp(
      0.05 + floorPressure * 0.1 + (s.deathRisk > 0.6 ? 0.1 : 0)
    );
    const negativeEventChance = clamp(
      0.2 + floorPressure * 0.2 + (hpRatio > 0.8 ? 0.15 : -0.05)
    );
    const highRiskEventChance = clamp(
      0.1 + riskFactor * 0.5 + (s.winStreak > 3 ? 0.15 : 0)
    );

    // ── 趋势判定 ──
    let trend = 'stable';
    let reason = '数值处于正常区间';
    if (finalMult > 1.8) {
      trend = 'rising';
      reason = '玩家状态强势，系统逐步施压';
    } else if (finalMult < 0.8) {
      trend = 'falling';
      reason = '玩家状态低迷，系统降低压力';
    }

    if (riskFactor > 0.2) {
      reason += '。近期选择偏向风险，提高惩罚力度';
    } else if (riskFactor < -0.1) {
      reason += '。近期选择偏保守，尝试诱导更高风险选项';
    }

    const decision = {
      enemyScaling: {
        hpMultiplier: parseFloat(hpMult.toFixed(2)),
        atkMultiplier: parseFloat(atkMult.toFixed(2)),
        aiAggression: parseFloat(aiAggression.toFixed(2)),
      },
      rewardScaling: {
        rewardMultiplier: parseFloat(rewardMult.toFixed(2)),
        rareItemChance: parseFloat(rareChance.toFixed(2)),
      },
      eventSystem: {
        negativeEventChance: parseFloat(negativeEventChance.toFixed(2)),
        highRiskEventChance: parseFloat(highRiskEventChance.toFixed(2)),
      },
      difficultyDrift: {
        trend,
        reason,
      },
      _raw: {
        hpRatio: parseFloat(hpRatio.toFixed(2)),
        floorPressure: parseFloat(floorPressure.toFixed(2)),
        streakPressure: parseFloat(streakPressure.toFixed(2)),
        hpFactor: parseFloat(hpFactor.toFixed(2)),
        riskFactor: parseFloat(riskFactor.toFixed(2)),
        finalMult: parseFloat(finalMult.toFixed(2)),
      },
    };

    _state._lastDecision = decision;
    return decision;
  }

  /**
   * AI Prompt 版本（需要网络）
   */
  async function calculateWithAI(override) {
    const s = { ..._state, ...(override || {}) };

    if (typeof AIModule !== 'undefined' && !AIModule.useMock()) {
      try {
        const inputState = {
          floor: s.floor,
          playerHP: s.playerHP,
          maxHP: s.maxHP,
          winStreak: s.winStreak,
          deathRisk: parseFloat(s.deathRisk.toFixed(2)),
          recentChoices: s.recentChoices.slice(-5),
        };

        const systemPrompt = '你是Roguelike动态难度平衡系统。根据玩家实时状态调整当前难度。返回严格JSON。';
        const userPrompt = `玩家状态: ${JSON.stringify(inputState, null, 2)}

返回JSON:
- enemyScaling: { hpMultiplier: 1.0-3.0, atkMultiplier: 1.0-3.0, aiAggression: 0-1 }
- rewardScaling: { rewardMultiplier: 0.5-2.5, rareItemChance: 0-1 }
- eventSystem: { negativeEventChance: 0-1, highRiskEventChance: 0-1 }
- difficultyDrift: { trend: "rising/falling/stable", reason: "一句解释" }`;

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
            temperature: 0.7,
            response_format: { type: 'json_object' },
          }),
        });
        const data = await resp.json();
        const result = JSON.parse(data.choices[0].message.content);
        _state._lastDecision = result;
        return result;
      } catch (_) { /* fallback */ }
    }

    return calculate(override);
  }

  /**
   * 获取当前难度调整的解释文本
   */
  function getDriftText() {
    const d = _state._lastDecision;
    if (!d) return '难度: 标准';
    const trend = d.difficultyDrift.trend;
    const trendEmoji = { rising: '\u2191', falling: '\u2193', stable: '\u2192' };
    return '\uD83D\uDCC8 ' + trendEmoji[trend] + ' ' + d.difficultyDrift.reason;
  }

  function clamp(v) { return Math.max(0, Math.min(1, v)); }

  // ── 公共接口 ──
  return {
    reset,
    update,
    recordChoice,
    addWinStreak,
    calculate,
    calculateWithAI,
    getDriftText,
    getState: () => ({ ..._state }),
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DynamicDifficulty;
}

﻿/**
 * DynamicContentDirector.js — 动态内容导演系统
 * ================================================
 * 根据玩家行为数据生成下一局游戏的整体倾向。
 * 输出用于调整：事件主题权重、难敵数值偏向、叙事基调。
 *
 * 包含：
 *   - Prompt 驱动的内容生成器（AI / Mock 双模式）
 *   - 基于 Player Profile 的 RunProfile 输出
 * ================================================
 */

const DynamicContentDirector = (() => {
  // ── 内建行为 → 配置映射 ──

  /**
   * 根据玩家资料生成 RunProfile（纯算法版本，无需 AI）
   * @param {object} profileContext - PlayerProfile.getContext() 输出
   * @returns {object} runProfile
   */
  function generateRunProfile(profileContext) {
    const p = profileContext || {};
    const style = p.mostUsedStyle || 'balanced';
    const risk = p.preferredRisk || 0.5;
    const winRate = p.winRate || 0;
    const avgFloor = p.avgFloorReached || 1;
    const deathCauses = p.deathCauses || [];

    // ── 推荐主题（基于死亡原因和风格） ──
    const recommendedTheme = pickTheme(style, deathCauses);

    // ── 难度调整 ──
    // 如果胜率低且喜欢冒险 -> 降低敌人强度但增加奖励诱惑
    // 如果胜率高且保守 -> 增加压力
    let enemyBias = '正常';
    let rewardBias = '平衡';
    let riskBias = '标准';

    if (winRate < 0.3) {
      enemyBias = '偏低';
      rewardBias = '诱惑型';
      riskBias = '保守';
    } else if (winRate > 0.7) {
      enemyBias = '偏高';
      rewardBias = '平衡';
      riskBias = '极端';
    }

    if (risk > 0.7) {
      riskBias = '极端';
      rewardBias = '诱惑型';
    } else if (risk < 0.3) {
      riskBias = '保守';
      rewardBias = '偏低';
    }

    // 根据死亡原因微调
    if (deathCauses.includes('greedy_choice') || deathCauses.includes('high_risk_trap')) {
      rewardBias = '偏低';
      riskBias = '保守';
    }
    if (deathCauses.includes('low_def') || deathCauses.includes('lack_of_defense')) {
      enemyBias = '偏低';
    }

    // ── 关卡压力曲线 ──
    let earlyGamePressure = 0.5;
    let midGameVolatility = 0.5;
    let lateGameScaling = 0.5;

    if (avgFloor < 3) {
      // 前期就挂 -> 降低前期压力
      earlyGamePressure = 0.3;
    } else if (avgFloor > 8) {
      // 能打到中后期 -> 增加后期挑战
      lateGameScaling = 0.7;
    }

    if (style === 'aggressive') {
      midGameVolatility = 0.7;
      lateGameScaling = 0.6;
    } else if (style === 'defensive') {
      earlyGamePressure = 0.4;
      midGameVolatility = 0.4;
    }

    // ── 叙事基调 ──
    const narrativeTone = pickTone(style, winRate, risk);

    return {
      recommendedTheme,
      difficultyAdjustment: {
        enemyBias,
        rewardBias,
        riskBias,
      },
      runModifier: {
        earlyGamePressure: clamp(earlyGamePressure),
        midGameVolatility: clamp(midGameVolatility),
        lateGameScaling: clamp(lateGameScaling),
      },
      narrativeTone,
      // 额外：关卡场景氛围描述（动态生成用）
      sceneAtmospheres: generateSceneAtmospheres(narrativeTone),
    };
  }

  // ── AI 调用版本 ──

  /**
   * 使用 AI Prompt 生成 RunProfile
   * @param {object} profileContext
   * @returns {Promise<object>}
   */
  async function generateRunProfileWithAI(profileContext) {
    if (typeof AIModule !== 'undefined' && !AIModule.useMock()) {
      try {
        const systemPrompt = `你是Roguelike游戏的"动态内容导演系统"。
根据玩家行为数据，生成下一局游戏的整体倾向。返回严格的JSON格式。`;

        const userPrompt = `玩家行为数据：
${JSON.stringify(profileContext, null, 2)}

请生成JSON，包含：
- "recommendedTheme": 推荐主题（遗迹/商人/诅咒/祝福/灾变/梦境/深渊/崩坏）
- "difficultyAdjustment": { enemyBias: "偏低"/"正常"/"偏高"/"压制", rewardBias: "偏低"/"平衡"/"诱惑型", riskBias: "保守"/"标准"/"极端" }
- "runModifier": { earlyGamePressure: 0-1, midGameVolatility: 0-1, lateGameScaling: 0-1 }
- "narrativeTone": "轻松"/"压抑"/"崩坏"/"疯狂"/"神秘"
- "sceneAtmospheres": 根据narrativeTone生成的3个场景氛围短句数组`;

        const result = await callAI(systemPrompt, userPrompt);
        if (result && result.recommendedTheme) return result;
      } catch (_) { /* fallback */ }
    }

    // Mock / 回退
    return generateRunProfile(profileContext);
  }

  // ── 内部辅助 ──

  function pickTheme(style, deaths) {
    const deathSet = new Set(deaths || []);
    // 根据死亡原因反向推荐
    if (deathSet.has('greedy_choice') || deathSet.has('high_risk_trap')) {
      return '祝福'; // 给保守一点的奖励向主题
    }
    if (deathSet.has('low_def') || deathSet.has('lack_of_defense')) {
      return '遗迹'; // 寻宝加强防御
    }
    if (deathSet.has('overwhelmed') || deathSet.has('boss_oneshot')) {
      return '诅咒'; // 黑暗力量寻求突破
    }
    // 按风格
    if (style === 'aggressive') return '灾变';
    if (style === 'defensive') return '商人';
    return ['遗迹', '梦境', '深渊'][Math.floor(Math.random() * 3)];
  }

  function pickTone(style, winRate, risk) {
    if (winRate < 0.2 && risk > 0.6) return '疯狂';
    if (winRate < 0.3) return '压抑';
    if (style === 'aggressive') return '崩坏';
    if (risk > 0.6) return '神秘';
    return '轻松';
  }

  function generateSceneAtmospheres(tone) {
    const pools = {
      '轻松': [
        '阳光透过树叶洒下斑驳的光影，微风带来了花香',
        '清澈的溪流在卵石间欢快地流淌',
        '远处的篝火温暖而明亮，照亮了前行的路',
      ],
      '压抑': [
        '灰暗的天空低垂着，压得人喘不过气',
        '枯树在风中发出吱呀的哀鸣',
        '浓雾笼罩着前方的道路，看不清三步之外',
      ],
      '崩坏': [
        '大地龟裂，岩浆在地缝中翻滚',
        '破碎的建筑殘骸在风中摇摇欲坠',
        '空气中弥漫着焦糊味和硫磺的气息',
      ],
      '疯狂': [
        '天空中的星辰旋转成诡异的漩涡',
        '耳边的低语从未停止，它们在诉说着不可名状的真相',
        '时间在这里失去了意义，昼夜在疯狂地交替',
      ],
      '神秘': [
        '蓝色的荧光蘑菇照亮了一条隐秘的小径',
        '古老的石碑上刻着无法解读的文字',
        '月光下，一道银色的大门凭空浮现',
      ],
    };
    return pools[tone] || pools['神秘'];
  }

  function clamp(v) { return Math.max(0, Math.min(1, v)); }

  

  // ── AI 调用辅助 ──
  async function callAI(systemPrompt, userPrompt) {
    const url = "https://api.openai.com/v1/chat/completions";
    const key = localStorage.getItem("openai_api_key");
    if (!key || key === "__MOCK_KEY__") {
      var fallback = getMockProfile();
      if (typeof AIModule !== "undefined" && AIModule.recordPromptLog) {
        AIModule.recordPromptLog("profile_director", [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ], fallback, 0, true);
      }
      return fallback;
    }
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + key,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.85,
          max_tokens: 1024,
          response_format: { type: "json_object" },
        }),
      });
      if (!resp.ok) throw new Error("API " + resp.status);
      const data = await resp.json();
      var result = JSON.parse(data.choices[0].message.content);
      if (typeof AIModule !== "undefined" && AIModule.recordPromptLog) {
        AIModule.recordPromptLog("profile_director", [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ], result, 0, false);
      }
      return result;
    } catch (err) {
      console.warn("[DynamicContentDirector] AI call failed, using mock:", err.message);
      var fallback = getMockProfile();
      if (typeof AIModule !== "undefined" && AIModule.recordPromptLog) {
        AIModule.recordPromptLog("profile_director", [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ], fallback, 0, true);
      }
      return fallback;
    }
  }

  // ── 公共接口 ──
  return {
    generateRunProfile,
    generateRunProfileWithAI,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = DynamicContentDirector;
}
﻿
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
      var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);
      if (event) event._aiGenerated = event._aiGenerated || false;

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
    var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);
      if (event) event._aiGenerated = event._aiGenerated || false;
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

var _selectedMode = null;

function showSetupModal() {
  try {
    var modal = document.getElementById('setupModal');
    if (modal) modal.style.display = 'flex';
    var savedMode = localStorage.getItem('roguelike_setup_mode');
    var savedKey = localStorage.getItem('roguelike_api_key');
    var info = document.getElementById('savedModeInfo');
    if (!info) return;
    if (savedMode) {
      var names = {template:'经典模板', api:'AI实时生成', free_ai:'AI体验版'};
      info.textContent = '上次使用: ' + (names[savedMode] || savedMode);
      if (savedMode === 'api' && savedKey) info.textContent += ' (Key已保存)';
      var opt = document.querySelector('.mode-option[data-mode="' + savedMode + '"]');
      if (opt) {
        document.querySelectorAll('.mode-option').forEach(function(o){o.classList.remove('active');});
        opt.classList.add('active');
        _selectedMode = savedMode;
        var btn = document.getElementById('startAdventureBtn');
        if (btn) btn.disabled = false;
        if (savedMode === 'api') {
          var area = document.getElementById('apiKeyArea');
          if (area) area.classList.add('show');
          if (savedKey) {
            var inp = document.getElementById('modalApiKeyInput');
            if (inp) inp.value = savedKey;
          } else if (btn) {
            btn.disabled = true;
          }
        }
      }
    } else {
      info.textContent = '';
    }
  } catch(e) { console.error('[setup] show error:', e); }
}

function hideSetupModal() {
  var modal = document.getElementById('setupModal');
  if (modal) modal.style.display = 'none';
}

function handleModeClick(e) {
  try {
    var option = e.currentTarget;
    document.querySelectorAll('.mode-option').forEach(function(o){o.classList.remove('active');});
    option.classList.add('active');
    _selectedMode = option.getAttribute('data-mode');
    console.log('[setup] Selected mode:', _selectedMode);
    var area = document.getElementById('apiKeyArea');
    var btn = document.getElementById('startAdventureBtn');
    if (!btn) { console.error('[setup] Btn not found!'); return; }
    if (_selectedMode === 'api') {
      if (area) area.classList.add('show');
      var key = document.getElementById('modalApiKeyInput').value.trim();
      btn.disabled = (key === '');
    } else {
      if (area) area.classList.remove('show');
      btn.disabled = false;
    }
    console.log('[setup] Btn disabled:', btn.disabled);
  } catch(e) { console.error('[setup] click error:', e); }
}

function recheckApiKey() {
  try {
    var key = document.getElementById('modalApiKeyInput').value.trim();
    var btn = document.getElementById('startAdventureBtn');
    if (_selectedMode === 'api' && btn) btn.disabled = (key === '');
  } catch(e) { console.error('[setup] recheck error:', e); }
}

function confirmSetup() {
  try {
    if (!_selectedMode) return;
    localStorage.setItem('roguelike_setup_mode', _selectedMode);
    if (_selectedMode === 'api') {
      var key = document.getElementById('modalApiKeyInput').value.trim();
      if (key) {
        localStorage.setItem('openai_api_key', key);
        localStorage.setItem('roguelike_api_key', key);
      }
    } else {
      localStorage.removeItem('roguelike_api_key');
    }
    var names = {template:'经典模板', api:'AI实时', free_ai:'AI体验版'};
    var label = document.getElementById('modeLabel');
    if (label) label.textContent = names[_selectedMode] || '';
    var row = document.getElementById('apiKeyRow');
    if (row) row.style.display = (_selectedMode === 'api') ? 'block' : 'none';
    hideSetupModal();
  } catch(e) { console.error('[setup] confirm error:', e); }
};
document.addEventListener('DOMContentLoaded', function () {
  
  showSetupModal();
  document.querySelectorAll('.mode-option').forEach(function(el){el.addEventListener('click',handleModeClick);});
  document.getElementById('modalApiKeyInput').addEventListener('input', recheckApiKey);
  document.getElementById('startAdventureBtn').addEventListener('click', confirmSetup);
  document.getElementById('settingsGear').addEventListener('click', function(){showSetupModal();});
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
    if (!localStorage.getItem('roguelike_setup_mode')) { showSetupModal(); return; }
    if (!localStorage.getItem('roguelike_setup_mode')) { showSetupModal(); return; }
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






