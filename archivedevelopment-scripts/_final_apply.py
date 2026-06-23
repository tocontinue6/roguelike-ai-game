import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

changes = 0

# 1. 中文文本替换
pairs = {
    'Start Adventure': '开 始 冒 险',
    'Demo': 'Demo 演示',
    'Start Adventure': '开 始 冒 险',
    'High Risk': '高回报',
    'Normal': '普通',
    'Easy': '休闲',
    'Hard': '困难',
    'Reward': '✦ 通关奖励',
    'Waiting for the brave...': '等待勇者踏上旅途...',
    'The world awaits...': '世界在等待勇者的降临...',
    'Select difficulty and begin your adventure.': '选择难度，点击下方按钮开始冒险。',
    'Path of the Brave': '勇者之路',
    'Floor': '第',
    'Skills: none': '技能: 无',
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
    'Export Log': '导出日志',
    'System': '系统',
    'Welcome back, warrior': '欢迎回来，勇者',
    'Based on your history...': '根据你的过往经历...',
    'Runs:': '总闯关',
    'Win rate:': '胜率:',
    'Avg Floor:': '平均到达:',
    'Style:': '风格:',
    'None': '暂无记录',
    'Default': '默认',
    'Standard': '标准',
    'Explore': '探索',
    'Detail': '详情',
    'Balanced': '均衡发展',
    'First journey. The world is neutral.': '这是你的第一次旅程。世界对每一个新来者都保持中立——但不会一直如此。',
}
for eng, chn in pairs.items():
    if eng in content:
        content = content.replace(eng, chn)
        changes += 1
print(f'Text replacements: {changes}')

# 2. 粒子数量: Math.round(6 + density * 10)
old_pc = 'var count = Math.round(6 + density * 10);'
new_pc = 'var count = Math.round(8 + density * 12);'
if old_pc in content:
    content = content.replace(old_pc, new_pc)
    print('Particle count: UPDATED')
else:
    print('Particle count: NOT FOUND')
    # Try different pattern
    for l in content.split('\n'):
        if 'Math.round' in l and 'density' in l:
            print('  Found:', l.strip()[:80])

# 3. 粒子颜色
old_c = "var isDark = corruptionLevel >= 3 && Math.random() < 0.3;\n        var bg = isDark ? 'rgba(180,40,40,0.4)' : '';\n        p.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + left + '%;animation-duration:' + dur + 's;animation-delay:' + delay + 's;opacity:' + op + ';' + (bg ? 'background:' + bg + ';' : '');"
new_c = "var isDark = corruptionLevel >= 3 && Math.random() < 0.3;\n        var colorOverride = isDark ? 'color:rgba(180,40,40,0.6);background:rgba(180,40,40,0.6);' : '';\n        p.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + left + '%;animation-duration:' + dur + 's;animation-delay:' + delay + 's;opacity:' + op + ';background:var(--theme-particle,rgba(200,180,160,0.12));' + colorOverride;"
if old_c in content:
    content = content.replace(old_c, new_c)
    print('Particle color: UPDATED')
else:
    print('Particle color: NOT FOUND')

# 4. setWorldState + updateBackground
old_sws = "if (DOM.eventType) {\n      var toneIcon = {\n        \"stable\": \"\", \"aberration\": \"\\u25cf\", \"despair\": \"\\u25cf\\u2605\", \n        \"madness\": \"\\u2606\\u2605\", \"timeline_corruption\": \"\\u2606\\u273f\"\n      };\n      var prefix = toneIcon[degradationState.narrativeTone] || \"\";\n      DOM.eventType.innerHTML = '<span class=\"type-line\"></span>' + prefix + \" \" + (degradationState.narrativeTone || \"\\u63a2\\u7d22\") + \" \\u00b7 \\u7b2c\" + (degradationState.floor || \"?\") + \"\\u5c42\";\n    }"
new_sws = "if (DOM.eventType) {\n      var toneIcon = {\n        \"stable\": \"\", \"aberration\": \"\\u25cf\", \"despair\": \"\\u25cf\\u2605\", \n        \"madness\": \"\\u2606\\u2605\", \"timeline_corruption\": \"\\u2606\\u273f\"\n      };\n      var prefix = toneIcon[degradationState.narrativeTone] || \"\";\n      DOM.eventType.innerHTML = '<span class=\"type-line\"></span>' + prefix + \" \" + (degradationState.narrativeTone || \"\\u63a2\\u7d22\") + \" \\u00b7 \\u7b2c\" + (degradationState.floor || \"?\") + \"\\u5c42\";\n    }\n    if (typeof updateBackground === 'function') {\n      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);\n    }"
if old_sws in content:
    content = content.replace(old_sws, new_sws)
    print('setWorldState: UPDATED')
else:
    print('setWorldState: NOT FOUND - checking content')
    idx = content.find('function setWorldState')
    if idx >= 0:
        print('  Found setWorldState at', idx)
        print('  Body:', repr(content[idx:idx+400]))

# 5. UIBinding export
if 'updateBackground: updateBackground,' not in content:
    old_export = '    setWorldState: setWorldState,\n    setGameState: setGameState,'
    new_export = '    setWorldState: setWorldState,\n    updateBackground: updateBackground,\n    setGameState: setGameState,'
    if old_export in content:
        content = content.replace(old_export, new_export)
        print('UIBinding export: ADDED')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('All applied. Size:', len(content))