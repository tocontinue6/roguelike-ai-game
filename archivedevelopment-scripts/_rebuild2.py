import sys, re
sys.stdout.reconfigure(encoding='utf-8')

js_dir = 'D:\\AI_Work\\Codex-Game(1)\\outputs'

# Read the current CSS from the broken html (it is still valid CSS)
with open(js_dir+'\\roguelike_game.html', 'r', encoding='utf-8') as f:
    broken_content = f.read()

# Extract CSS
style_start = broken_content.find('<style>')
style_end = broken_content.find('</style>')
css = broken_content[style_start+7:style_end]

# Read all JS source files
files = ['GameState.js','PlayerProfile.js','SeedGenerator.js','WorldGenerator.js','WorldDegradationModel.js','WorldMemory.js','aiModule.js','DynamicContentDirector.js','DynamicDifficulty.js','eventSystem.js','combatSystem.js','GameDirector.js','UIBinding.js','main.js']
all_js = ''
for f in files:
    with open(js_dir+'\\'+f, 'r', encoding='utf-8') as fh:
        all_js += '\n// === '+f+' ===\n'+fh.read()+'\n'

# Build HTML body structure from original sources
# Since the HTML structure was destroyed, we need to use a minimal working template
# that matches the DOM ids used in UIBinding.js
body_html = '''
<div id="gameContent">
<div id="worldStatusPanel">
  <div class="ws-row"><span class="ws-label">World</span><span class="ws-value" id="wsWorldName">-</span></div>
  <div class="ws-row"><span class="ws-label">Stability</span><span id="wsStability"><span class="stability-bar-wrap" id="wsStabilityBar"><span class="stability-bar-fill" style="width:100%;background:#4a9a5a"></span></span><span id="wsStabilityPct">100%</span></span></div>
  <div class="ws-row"><span class="ws-label">Corruption</span><span class="ws-value" id="wsCorruption"><span class="ws-corruption-dot ws-corruption-0"></span>0</span><span id="corruptionIndicator" style="display:none"></span></div>
  <div class="ws-row"><span class="ws-label">Stage</span><span class="ws-value" id="wsStage">Explore</span></div>
  <div class="ws-row" id="wsMemoriesRow" style="display:none"><span class="ws-label">Memory</span><span class="ws-value" id="wsMemories"></span></div>
  <div class="flavor-text" id="worldFlavorText">The world awaits...</div>
</div>
<div id="narrativePanel">
  <div id="eventTypeRow"><span id="eventType"><span class="type-line"></span>Waiting</span></div>
  <div id="eventTitle">Path of the Brave</div>
  <div id="introText"><span style="color:#4a5578;font-style:italic">Select difficulty and begin your adventure.</span></div>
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

output = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>AI Narrative Roguelike</title>\n<style>\n'+css+'\n</style>\n</head>\n<body>\n'+body_html+'\n<script>\n'+all_js+'\n</script>\n</body>\n</html>'

with open(js_dir+'\\roguelike_game.html', 'w', encoding='utf-8') as f:
    f.write(output)
print('Done. Output size:', len(output))