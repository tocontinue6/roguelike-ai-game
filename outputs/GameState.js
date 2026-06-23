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
