import sys, re
sys.stdout.reconfigure(encoding='utf-8')
js_dir = 'D:\\AI_Work\\Codex-Game(1)\\outputs'

with open(js_dir+'\\roguelike_game.html','rb') as f:
    raw = f.read()
style_start = raw.find(b'<style>')
style_end = raw.find(b'</style>')
css = raw[style_start+7:style_end].decode('latin-1')

files = ['GameState.js','PlayerProfile.js','SeedGenerator.js','WorldGenerator.js','WorldDegradationModel.js','WorldMemory.js','aiModule.js','DynamicContentDirector.js','DynamicDifficulty.js','eventSystem.js','combatSystem.js','GameDirector.js','UIBinding.js','main.js']
all_js = ''
for f in files:
    with open(js_dir+'\\'+f,'r',encoding='utf-8') as fh:
        all_js += '\n// === '+f+' ===\n'+fh.read()+'\n'

text = raw.decode('latin-1')
body_start = text.find('<body>')
body_end = text.find('</body>')
body_all = text[body_start+6:body_end]
first_script = body_all.find('<script>')
if first_script >= 0:
    html_struct = body_all[:first_script]
else:
    html_struct = body_all
html_struct = re.sub(r'[^\x20-\x7e\n\r<>&#;\/\'\"=]','',html_struct)
html_struct = re.sub(r' +',' ',html_struct)
html_struct = re.sub(r' \n','\n',html_struct)
html_struct = re.sub(r'\n +','\n',html_struct)

output = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>AI Narrative Roguelike</title>\n<style>\n'+css+'\n</style>\n</head>\n<body>\n'+html_struct+'\n<script>\n'+all_js+'\n</script>\n</body>\n</html>'

with open(js_dir+'\\roguelike_game.html','w',encoding='utf-8') as f:
    f.write(output)
print('Done. Output size:',len(output))