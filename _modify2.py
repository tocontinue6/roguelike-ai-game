import sys, re
sys.stdout.reconfigure(encoding='utf-8')

path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# === Mod1: 在 setWorldState 中，找到 "  }" 后跟换行和 "return {" 的部分 ===
# 定位 function setWorldState
sws_start = content.find('function setWorldState(degradationState)')
print('setWorldState at:', sws_start)

# 在这个函数范围内找 "  }" 然后是 "\n\nreturn {"
search_area = content[sws_start:sws_start+800]
# 找函数结尾
close_brace = search_area.find('\n  }\n')
close_brace2 = search_area.find('\n  }\n\nreturn {')
print('close_brace at:', close_brace, 'close_brace2 at:', close_brace2)

if close_brace2 >= 0:
    abs_pos = sws_start + close_brace2
    before = content[abs_pos:abs_pos+30]
    print('Context before replace:', repr(before))
    
    insert_code = '\n    if (typeof updateBackground === \'function\') {\n      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);\n    }'
    
    # 在 "  }\n\nreturn {" 中 "  }" 后插入
    content = content[:abs_pos] + '  }' + insert_code + '\n\nreturn {'
    print('Mod1: setWorldState updateBackground call INSERTED')
    
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('Saved')
else:
    print('Cannot find close brace pattern')
    print('Search area sample:', repr(search_area[500:700]))