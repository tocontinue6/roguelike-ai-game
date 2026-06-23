import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

sws_start = content.find('function setWorldState(degradationState)')
# Find next function start or 'return {' that marks UIBinding return
# setWorldState is at 155773. After it comes _particleManager, then 'return {' of UIBinding
segment = content[sws_start:sws_start+800]
# Split by lines and show where "  }" or "return {" appears
lines = segment.split('\n')
for i, l in enumerate(lines):
    stripped = l.strip()
    if stripped == '}' or stripped == '  }' or stripped == 'return {' or 'Dynamic Background' in l:
        print(f'{i}: [{l}]')