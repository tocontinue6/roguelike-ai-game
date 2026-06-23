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