const fs = require('fs');
let html = fs.readFileSync('D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html', 'utf8');

// STEP 1: Add setup modal CSS before </style>
const modalCSS = `
/* Setup Modal */
#setupModal{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,8,16,0.94);z-index:9999;display:flex;align-items:center;justify-content:center;animation:fadeIn 0.5s ease}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
#setupModal .modal-card{background:#12121e;border:1px solid rgba(200,176,144,0.2);border-radius:16px;padding:32px 28px;max-width:440px;width:90%;text-align:center}
#setupModal .modal-title{font-size:22px;color:#e0d0b0;font-weight:700;margin-bottom:20px;letter-spacing:2px}
#setupModal .mode-options{display:flex;flex-direction:column;gap:10px;margin-bottom:20px}
#setupModal .mode-option{background:rgba(255,255,255,0.02);border:2px solid rgba(255,255,255,0.06);border-radius:12px;padding:14px 16px;cursor:pointer;text-align:left;transition:all 0.3s;display:flex;align-items:center;gap:12px}
#setupModal .mode-option:hover{background:rgba(200,160,96,0.06);border-color:rgba(200,160,96,0.15)}
#setupModal .mode-option.active{background:rgba(200,160,96,0.1);border-color:#c8a060}
#setupModal .mode-icon{font-size:24px;width:36px;text-align:center}
#setupModal .mode-info{flex:1}
#setupModal .mode-name{font-size:15px;color:#c8d0e0;font-weight:500}
#setupModal .mode-desc{font-size:11px;color:#6a7a9a;margin-top:2px}
#setupModal .api-key-area{display:none;margin-bottom:16px;padding:12px;background:rgba(255,255,255,0.02);border-radius:8px}
#setupModal .api-key-area.show{display:block}
#setupModal .api-key-area input{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:6px;padding:8px 10px;color:#b8c0d0;font-size:13px;font-family:inherit;outline:none;margin-bottom:6px}
#setupModal .btn-start-adventure{background:linear-gradient(135deg,#4a3a2a,#2a1a1a);border:1px solid rgba(200,176,144,0.3);border-radius:30px;padding:12px 36px;font-size:16px;color:#c8b090;cursor:pointer;font-family:inherit;letter-spacing:3px;transition:all 0.3s;width:100%;margin-top:8px}
#setupModal .btn-start-adventure:disabled{opacity:0.4;cursor:not-allowed}
#setupModal .saved-mode-info{font-size:10px;color:#5a6a7a;margin-top:8px}
`;

html = html.replace('</style>', modalCSS + '\n</style>');

// STEP 2: Add ai_event_pack.js script tag
html = html.replace('<script>', '<script src="ai_event_pack.js"></script>\n<script>');

// STEP 3: Add setup modal HTML
const modalHTML = '\n<div id="setupModal">\n  <div class="modal-card">\n    <div class="modal-title">选择游戏模式</div>\n    <div class="mode-options">\n      <div class="mode-option" data-mode="template" id="modeTemplate">\n        <div class="mode-icon">🏛️</div>\n        <div class="mode-info">\n          <div class="mode-name">经典模板</div>\n          <div class="mode-desc">使用内置预制事件模板，无需联网，内容固定</div>\n        </div>\n      </div>\n      <div class="mode-option" data-mode="api" id="modeApi">\n        <div class="mode-icon">🤖</div>\n        <div class="mode-info">\n          <div class="mode-name">AI 实时生成</div>\n          <div class="mode-desc">连接 OpenAI API 实时生成事件，需输入 API Key</div>\n        </div>\n      </div>\n      <div class="mode-option" data-mode="free_ai" id="modeFreeAi">\n        <div class="mode-icon">✨</div>\n        <div class="mode-info">\n          <div class="mode-name">AI 体验版</div>\n          <div class="mode-desc">使用预先生成的 AI 事件库，免费体验 AI 叙事</div>\n        </div>\n      </div>\n    </div>\n    <div class="api-key-area" id="apiKeyArea">\n      <input type="password" id="modalApiKeyInput" placeholder="输入你的 OpenAI API Key">\n      <div style="font-size:10px;color:#5a6a7a">Key 仅保存在本地浏览器中</div>\n    </div>\n    <button class="btn-start-adventure" id="startAdventureBtn" disabled>开 始 冒 险</button>\n    <div class="saved-mode-info" id="savedModeInfo"></div>\n  </div>\n</div>\n';

html = html.replace('<div id="gameContent">', '<div id="gameContent">\n' + modalHTML);

// STEP 4: Add gear icon to HUD
html = html.replace(
  '<span class="skills-mini" id="skillsDisplay">',
  '<span id="modeLabel" style="font-size:10px;color:#5a6a7a;margin-right:4px"></span><span style="cursor:pointer;font-size:14px;color:#5a6a7a" id="settingsGear" title="打开设置">⚙</span><span class="skills-mini" id="skillsDisplay">'
);

// STEP 5: Add setup modal JS functions before DOMContentLoaded
const setupModalJS = `
// === Setup Modal Logic ===
var _selectedMode = null;

function showSetupModal() {
  var modal = document.getElementById('setupModal');
  if (modal) modal.style.display = 'flex';
  var savedMode = localStorage.getItem('roguelike_setup_mode');
  var savedKey = localStorage.getItem('roguelike_api_key');
  var info = document.getElementById('savedModeInfo');
  if (savedMode) {
    var modeNames = { template:'经典模板', api:'AI实时生成', free_ai:'AI体验版' };
    info.textContent = '上次使用: ' + (modeNames[savedMode] || savedMode) + (savedKey && savedMode === 'api' ? ' (API Key 已保存)' : '');
    var opt = document.querySelector('.mode-option[data-mode="' + savedMode + '"]');
    if (opt) {
      document.querySelectorAll('.mode-option').forEach(function(o) { o.classList.remove('active'); });
      opt.classList.add('active');
      _selectedMode = savedMode;
      var btn = document.getElementById('startAdventureBtn');
      if (btn) btn.disabled = false;
      if (savedMode === 'api' && savedKey) {
        document.getElementById('modalApiKeyInput').value = savedKey;
        document.getElementById('apiKeyArea').classList.add('show');
      } else if (savedMode === 'api' && !savedKey) {
        document.getElementById('apiKeyArea').classList.add('show');
        if (btn) btn.disabled = true;
      }
    }
  } else {
    info.textContent = '';
  }
}

function hideSetupModal() {
  var modal = document.getElementById('setupModal');
  if (modal) modal.style.display = 'none';
}

function selectMode() {
  document.querySelectorAll('.mode-option').forEach(function(o) { o.classList.remove('active'); });
  this.classList.add('active');
  _selectedMode = this.dataset.mode;
  var apiArea = document.getElementById('apiKeyArea');
  var btn = document.getElementById('startAdventureBtn');
  if (_selectedMode === 'api') {
    apiArea.classList.add('show');
    var key = document.getElementById('modalApiKeyInput').value.trim();
    btn.disabled = !key;
  } else {
    apiArea.classList.remove('show');
    btn.disabled = false;
  }
}

function recheckApiKey() {
  var key = document.getElementById('modalApiKeyInput').value.trim();
  var btn = document.getElementById('startAdventureBtn');
  if (_selectedMode === 'api') btn.disabled = !key;
}

function confirmSetup() {
  if (!_selectedMode) return;
  localStorage.setItem('roguelike_setup_mode', _selectedMode);
  if (_selectedMode === 'api') {
    var key = document.getElementById('modalApiKeyInput').value.trim();
    if (key) { localStorage.setItem('openai_api_key', key); localStorage.setItem('roguelike_api_key', key); }
  } else {
    localStorage.removeItem('roguelike_api_key');
  }
  var modeNames = { template:'经典模板', api:'AI实时', free_ai:'AI体验版' };
  var label = document.getElementById('modeLabel');
  if (label) label.textContent = modeNames[_selectedMode] || '';
  var apiRow = document.getElementById('apiKeyRow');
  if (apiRow) apiRow.style.display = _selectedMode === 'api' ? 'block' : 'none';
  hideSetupModal();
}
`;

html = html.replace(
  "document.addEventListener('DOMContentLoaded', function () {",
  setupModalJS + "\ndocument.addEventListener('DOMContentLoaded', function () {\n  showSetupModal();\n  document.querySelectorAll('.mode-option').forEach(function(el) { el.addEventListener('click', selectMode); });\n  document.getElementById('modalApiKeyInput').addEventListener('input', recheckApiKey);\n  document.getElementById('startAdventureBtn').addEventListener('click', confirmSetup);\n  document.getElementById('settingsGear').addEventListener('click', function() { showSetupModal(); });"
);

// STEP 6: Modify EventSystem.generateEvent to check mode
var genEventStr = 'function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {\n    var isBattle = Math.random() < 0.35;';
var newGenEventStr = 'async function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {\n    var mode = localStorage.getItem(\\'roguelike_setup_mode\\') || \\'template\\';\n    if (mode === \\'free_ai\\' && typeof getRandomAIEvent === \\'function\\') {\n      var _evt = getRandomAIEvent(floor, difficulty);\n      if (_evt) { _evt._aiGenerated = true; _evt.theme = _evt.theme || \\'冒险\\'; return scaleEvent(_evt, difficulty, floor, dynamicAdj); }\n    }\n    if (mode === \\'api\\' && typeof AIModule !== \\'undefined\\' && !AIModule.useMock()) {\n      try {\n        var _ctx = { player: player || {} };\n        if (player && player.skills) _ctx.player.skills = player.skills;\n        var _aiEvt = await AIModule.generateEvent(_ctx, difficulty, floor);\n        if (_aiEvt && _aiEvt.choices && _aiEvt.choices.length > 0) { _aiEvt._aiGenerated = true; return _aiEvt; }\n      } catch(e) {}\n    }\n    var isBattle = Math.random() < 0.35;';

html = html.replace(genEventStr, newGenEventStr);

// STEP 7: Modify floorLoop event generation
var oldFloor = "var event;\n      if (!AIModule.useMock()) {\n        try {\n          event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor);\n          if (event) event._aiGenerated = true;\n        } catch(e) {\n          event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n          if (event) event._aiGenerated = false;\n        }\n      } else {\n        event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n        if (event) event._aiGenerated = false;\n      }";
var newFloor = "var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n      if (event) event._aiGenerated = event._aiGenerated || false;";
html = html.replace(oldFloor, newFloor);

// STEP 8: Modify demoMode event generation  
var oldDemo = "var event;\n      if (!AIModule.useMock()) {\n        try { event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor); if (event) event._aiGenerated = true; } catch(e) { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }\n      } else { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }";
var newDemo = "var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n      if (event) event._aiGenerated = event._aiGenerated || false;";
html = html.replace(oldDemo, newDemo);

// STEP 9: Fix start button to check mode
html = html.replace(
  "document.getElementById('startBtn').addEventListener('click', async function () {",
  "document.getElementById('startBtn').addEventListener('click', async function () {\n    var mode2 = localStorage.getItem('roguelike_setup_mode');\n    if (!mode2) { showSetupModal(); return; }"
);

// STEP 10: Hide apiKeyRow initially, show based on mode
// Also in DOMContentLoaded, check saved mode to show/hide apiKeyRow
var dclBlock = html.indexOf("// Check saved API Key state");
if (dclBlock > 0) {
  var insertModeCheck = "  // Check saved setup mode\n  var dclMode = localStorage.getItem('roguelike_setup_mode');\n  if (dclMode) {\n    var modeNames2 = { template:'经典模板', api:'AI实时', free_ai:'AI体验版' };\n    var lbl = document.getElementById('modeLabel');\n    if (lbl) lbl.textContent = modeNames2[dclMode] || '';\n    var apiRow2 = document.getElementById('apiKeyRow');\n    if (apiRow2) apiRow2.style.display = dclMode === 'api' ? 'block' : 'none';\n  }\n";
  html = html.slice(0, dclBlock) + insertModeCheck + html.slice(dclBlock);
}

fs.writeFileSync('D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html', html, 'utf8');
console.log('OK - File written. Size:', html.length);
