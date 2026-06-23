import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

sws_start = content.find('function setWorldState(degradationState)')
func_body = content[sws_start:sws_start+300]
# Print as lines
lines = func_body.split('\n')
for i, l in enumerate(lines):
    print(f'{i}: [{l}]')