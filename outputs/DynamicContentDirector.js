/**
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