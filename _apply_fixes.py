import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

changes = 0

# === 改进1: 按钮文本 英文→中文 ===
buttons = {
    'Start Adventure': '开 始 冒 险',
    'Demo': 'Demo 演示',
    'Export Log': '导出日志',
    'Normal': '普通',
    'Easy': '休闲',
    'Hard': '困难',
    'High Risk': '高回报',
    'Waiting': '等待开始',
    'Reward': '✦ 通关奖励',
    'The world awaits...': '世界在等待勇者的降临...',
    'Select difficulty and begin your adventure.': '选择难度，点击下方按钮开始冒险。',
    'Welcome back, warrior': '欢迎回来，勇者',
    'Path of the Brave': '勇者之路',
    'World': '世界',
    'Stability': '稳定度',
    'Corruption': '腐化',
    'Stage': '阶段',
    'Memory': '世界记忆',
    'Expand': '展开',
    'AI Director': 'AI 导演分析',
    'Style': '风格',
    'Risk': '风险',
    'Avg Floor': '平均层',
    'Death Cause': '死因',
    'Theme': '推荐主题',
    'Enemy Bias': '难度倾向',
    'Reward Bias': '奖励倾向',
    'Risk Bias': '风险倾向',
    'Tone': '叙事基调',
    'Prompt Log': 'Prompt 日志记录',
    'AI call logs...': 'AI 调用日志将在此实时显示...',
    'No call records': '暂无调用记录',
    'Export Log': '导出日志',
    'Floor': '第',
    'Skills: none': '技能: 无',
    'Skill': '技能',
    'H': '♥',
    'A': '⚔',
    'D': '🛡',
    'X': '✕',
    'First journey. The world is neutral.': '这是你的第一次旅程。世界对每一个新来者都保持中立——但不会一直如此。',
    'Based on your history...': '根据你的过往经历...',
    'Runs:': '总闯关',
    'Win rate:': '胜率:',
    'Avg Floor:': '平均到达:',
    'Style:': '风格:',
    'Aggressive': '激进进攻',
    'Balanced': '均衡发展',
    'Defensive': '防守反击',
    'High Risk(': '高风险偏好(',
    'Medium(': '中等风险(',
    'Conservative(': '保守型(',
    'None': '暂无记录',
    'Default': '默认',
    'Normal': '正常',
    'Standard': '标准',
    'Explore': '探索',
    'Detail': '详情',
    '[MOCK]': '[MOCK]',
    'Error:': '❌',
}
for eng, chn in buttons.items():
    if eng in content:
        content = content.replace(eng, chn)
        changes += 1
print(f'Button text changes: {changes}')

# === 改进2: 粒子数量扩展 (6->8+ 10->15个) ===
# UIBinding 中的粒子管理
old_particle_count = 'var count = Math.round(6 + density * 10);'
new_particle_count = 'var count = Math.round(8 + density * 12);'
if old_particle_count in content:
    content = content.replace(old_particle_count, new_particle_count)
    print('Particle count: UPDATED (8+den*12)')
else:
    print('Particle count: pattern not found')

# === 改进3: 粒子颜色跟随 var(--theme-particle) ===
old_particle_color = '''var isDark = corruptionLevel >= 3 && Math.random() < 0.3;
        var bg = isDark ? 'rgba(180,40,40,0.4)' : '';
        p.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + left + '%;animation-duration:' + dur + 's;animation-delay:' + delay + 's;opacity:' + op + ';' + (bg ? 'background:' + bg + ';' : '');'''
new_particle_color = '''var isDark = corruptionLevel >= 3 && Math.random() < 0.3;
        var colorOverride = isDark ? 'color:rgba(180,40,40,0.6);background:rgba(180,40,40,0.6);' : '';
        p.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + left + '%;animation-duration:' + dur + 's;animation-delay:' + delay + 's;opacity:' + op + ';background:var(--theme-particle,rgba(200,180,160,0.12));' + colorOverride;'''
if old_particle_color in content:
    content = content.replace(old_particle_color, new_particle_color)
    print('Particle color: UPDATED (var(--theme-particle))')
else:
    print('Particle color: pattern not found')

# === 改进4: setWorldState 中加入 updateBackground 调用 ===
# 在 if (DOM.eventType) { ... } 的 } 之后, 在函数结束的 } 之前插入
old_setworldstate_end = '''      DOM.eventType.innerHTML = '<span class="type-line"></span>' + prefix + " " + (degradationState.narrativeTone || "探索") + " · 第" + (degradationState.floor || "?") + "层";
    }
  }'''
new_setworldstate_end = '''      DOM.eventType.innerHTML = '<span class="type-line"></span>' + prefix + " " + (degradationState.narrativeTone || "探索") + " · 第" + (degradationState.floor || "?") + "层";
    }
    // 更新动态背景（粒子、符号、雾气、glitch跟随）
    if (typeof updateBackground === 'function') {
      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);
    }
  }'''
if old_setworldstate_end in content:
    content = content.replace(old_setworldstate_end, new_setworldstate_end)
    print('setWorldState: updateBackground call ADDED')
else:
    print('setWorldState: pattern not found')

# === 改进5: 确保 UIBinding return 中有 updateBackground 导出 ===
if 'updateBackground: updateBackground,' not in content:
    old_return_item = '    setWorldState: setWorldState,\n    setGameState: setGameState,'
    new_return_item = '    setWorldState: setWorldState,\n    updateBackground: updateBackground,\n    setGameState: setGameState,'
    if old_return_item in content:
        content = content.replace(old_return_item, new_return_item)
        print('UIBinding export: updateBackground ADDED')
    else:
        print('UIBinding export: pattern not found')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('All changes applied. File size:', len(content))