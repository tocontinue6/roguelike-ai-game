/**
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
