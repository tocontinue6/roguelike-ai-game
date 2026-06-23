import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Find setWorldState function and its closing
sws_start = content.find('function setWorldState(degradationState)')
print('setWorldState at:', sws_start)

# Extract setWorldState function body
func_body = content[sws_start:sws_start+200]
print('First 200 chars:', repr(func_body))

# Find the closing "  }" of the function
# The function ends with "  }\n" followed by "\n  // -- Dynamic Background Manager --"
closing = func_body.find('\n  }')
print('Closing brace at:', closing, ', char:', repr(func_body[closing:closing+30]))

if closing >= 0:
    abs_pos = sws_start + closing
    # Insert before the closing }
    insert_code = '\n    if (typeof updateBackground === \'function\') {\n      updateBackground(degradationState.corruptionLevel, null, degradationState.floor || 1);\n    }'
    content = content[:abs_pos] + insert_code + content[abs_pos:]
    print('Mod1: updateBackground call INSERTED into setWorldState')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Saved')