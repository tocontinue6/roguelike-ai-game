/**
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
