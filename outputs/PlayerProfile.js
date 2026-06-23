/**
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
