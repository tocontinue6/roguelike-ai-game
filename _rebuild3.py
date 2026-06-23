import sys
sys.stdout.reconfigure(encoding='utf-8')
js_dir = 'D:\\AI_Work\\Codex-Game(1)\\outputs'

# Read CSS from the cleanest available source - the original backup
# Actually, let's check if the previous rebuild is OK by reading the CSS from the broken file carefully
# The key issue is that CSS comments in Chinese get garbled, but CSS rules are ASCII
# So I'll just extract CSS bytes and keep as-is

with open(js_dir+'\\roguelike_game.html', 'rb') as f:
    raw = f.read()
text = raw.decode('latin-1')
style_start = text.find('<style>')
style_end = text.find('</style>')
css = text[style_start+7:style_end]
# Don't clean CSS at all - CSS rules are ASCII, garbled comments don't matter

# Read JS source files
files = ['GameState.js','PlayerProfile.js','SeedGenerator.js','WorldGenerator.js','WorldDegradationModel.js','WorldMemory.js','aiModule.js','DynamicContentDirector.js','DynamicDifficulty.js','eventSystem.js','combatSystem.js','GameDirector.js','UIBinding.js','main.js']
all_js = ''
for f in files:
    with open(js_dir+'\\'+f, 'r', encoding='utf-8') as fh:
        all_js += '\n// === '+f+' ===\n'+fh.read()+'\n'

body_html = '''
<div id="gameContent">
<div id="worldStatusPanel">
  <div class="ws-row"><span class="ws-label">世界</span><span class="ws-value" id="wsWorldName">-</span></div>
  <div class="ws-row"><span class="ws-label">稳定度</span><span id="wsStability"><span class="stability-bar-wrap" id="wsStabilityBar"><span class="stability-bar-fill" style="width:100%;background:#4a9a5a"></span></span><span id="wsStabilityPct">100%</span></span></div>
  <div class="ws-row"><span class="ws-label">腐化</span><span class="ws-value" id="wsCorruption"><span class="ws-corruption-dot ws-corruption-0"></span>0</span><span id="corruptionIndicator" style="display:none"></span></div>
  <div class="ws-row"><span class="ws-label">阶段</span><span class="ws-value" id="wsStage">探索</span></div>
  <div class="ws-row" id="wsMemoriesRow" style="display:none"><span class="ws-label">世界记忆</span><span class="ws-value" id="wsMemories"></span></div>
  <div class="flavor-text" id="worldFlavorText">世界在等待勇者的降临...</div>
</div>
<div id="narrativePanel">
  <div id="eventTypeRow"><span id="eventType"><span class="type-line"></span>等待开始</span></div>
  <div id="eventTitle">勇者之路</div>
  <div id="introText"><span style="color:#4a5578;font-style:italic">选择难度，点击下方按钮开始冒险。</span></div>
  <div id="hookText" style="display:none"></div>
</div>
<div id="choicesPanel"><div class="choices" id="choices">
<button id="choice0"><span class="choice-idx">I</span><div class="choice-text-wrapper"><span class="choice-text">--</span><span class="choice-preview"></span></div></button>
<button id="choice1"><span class="choice-idx">II</span><div class="choice-text-wrapper"><span class="choice-text">--</span><span class="choice-preview"></span></div></button>
<button id="choice2"><span class="choice-idx">III</span><div class="choice-text-wrapper"><span class="choice-text">--</span><span class="choice-preview"></span></div></button>
</div></div>
<div id="rewardPanel"><div class="reward-title">Reward</div><div class="reward-choices" id="rewardChoices"></div></div>
<div id="hudPanel"><div class="stat-group">
<div class="stat"><span class="icon hp">H</span><span class="label">HP</span><span class="value" id="hpVal">--</span></div>
<div class="stat"><span class="icon atk">A</span><span class="label">ATK</span><span class="value" id="atkVal">--</span></div>
<div class="stat"><span class="icon def">D</span><span class="label">DEF</span><span class="value" id="defVal">--</span></div>
</div><span class="floor-badge" id="floorDisplay">Floor 1</span><span class="skills-mini" id="skillsDisplay">Skills: none</span></div>
<div id="logPanel"><div id="logArea"><div class="log-entry"><span class="log-time">[System]</span>Waiting for the brave...</div></div></div>
<div id="startPanel"><div class="start-btn-wrap">
<button class="btn-diff active" data-diff="normal">Normal</button>
<button class="btn-diff" data-diff="easy">Easy</button>
<button class="btn-diff" data-diff="hard">Hard</button>
<button class="btn-diff" data-diff="highRisk">High Risk</button>
</div>
<button class="btn-start" id="startBtn">Start Adventure</button>
<button class="btn-start" id="demoBtn" style="background:linear-gradient(135deg,#2d5a27,#1a3a15)">Demo</button>
<button class="btn-start" id="exportPromptBtn" style="background:linear-gradient(135deg,#5a3a6a,#3a2a4a);font-size:13px">Export Log</button>
</div>
<div id="aiDirectorPanel" class="director-panel">
  <div class="director-header" id="directorHeader"><span>AI Director</span><span id="directorToggle">Expand</span></div>
  <div class="director-body" id="directorBody">
    <div class="director-row"><span class="dir-label">Style</span><span class="dir-value" id="dirStyle">-</span></div>
    <div class="director-row"><span class="dir-label">Risk</span><span class="dir-value" id="dirRisk">-</span></div>
    <div class="director-row"><span class="dir-label">Avg Floor</span><span class="dir-value" id="dirAvgFloor">-</span></div>
    <div class="director-row"><span class="dir-label">Death Cause</span><span class="dir-value" id="dirDeathCauses">-</span></div>
    <div class="director-row"><span class="dir-label">Theme</span><span class="dir-value" id="dirTheme">-</span></div>
    <div class="director-row"><span class="dir-label">Enemy Bias</span><span class="dir-value" id="dirEnemyBias">-</span></div>
    <div class="director-row"><span class="dir-label">Reward Bias</span><span class="dir-value" id="dirRewardBias">-</span></div>
    <div class="director-row"><span class="dir-label">Risk Bias</span><span class="dir-value" id="dirRiskBias">-</span></div>
    <div class="director-row"><span class="dir-label">Tone</span><span class="dir-value" id="dirTone">-</span></div>
    <div class="dir-narrative" id="dirNarrative"></div>
  </div>
</div>
<div id="promptLogPanel">
  <div class="panel-header" id="promptPanelHeader"><span>Prompt Log <span id="promptCount">(0)</span></span><span class="panel-close" id="promptPanelClose">X</span></div>
  <div id="promptLogContent"><div style="color:#5a6a8a;font-size:11px;padding:8px;text-align:center">AI call logs...</div></div>
</div>
</div>
<div class="particle-layer"></div>
'''

output = '<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>AI Narrative Roguelike</title>\n<style>\n'+css+'\n</style>\n</head>\n<body>\n'+body_html+'\n<script>\n'+all_js+'\n</script>\n</body>\n</html>'

with open(js_dir+'\\roguelike_game.html', 'w', encoding='utf-8') as f:
    f.write(output)
print('Rebuilt. Size:', len(output))