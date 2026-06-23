import sys, re
sys.stdout.reconfigure(encoding='utf-8')

path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# === Mod1: setWorldState -> updateBackground call ===
old_end = '      DOM.eventType.innerHTML = \'<span class="type-line"></span>\' + prefix + " " + (degradationState.narrativeTone || "探索") + " 路 绗?" + (degradationState.floor || "?") + "灞?";\n    }\n  }\n\nreturn {'
new_end = '      DOM.eventType.innerHTML = \'<span class="type-line"></span>\' + prefix + " " + (degradationState.narrativeTone || "探索") + " 路 绗?" + (degradationState.floor || "?") + "灞?";\n    }\n    if (typeof updateBackground === \'function\') {\n      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);\n    }\n  }\n\nreturn {'

if old_end in content:
    content = content.replace(old_end, new_end)
    print('Mod1 OK')
else:
    print('Mod1 WARNING - not found')
    idx = content.find('DOM.eventType.innerHTML')
    if idx >= 0:
        print('  Found at', idx, ':', repr(content[idx:idx+200]))

# Save first
with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Saved')