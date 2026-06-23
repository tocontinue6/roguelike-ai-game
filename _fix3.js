const fs = require("fs");
let html = fs.readFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", "utf8");
let c = 0;

// STEP 1: CSS
const css = "\n/* Setup Modal */\n#setupModal{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(8,8,16,0.94);z-index:9999;display:flex;align-items:center;justify-content:center;animation:fadeIn 0.5s ease}\n@keyframes fadeIn{from{opacity:0}to{opacity:1}}\n#setupModal .modal-card{background:#12121e;border:1px solid rgba(200,176,144,0.2);border-radius:16px;padding:32px 28px;max-width:440px;width:90%;text-align:center}\n#setupModal .modal-title{font-size:22px;color:#e0d0b0;font-weight:700;margin-bottom:20px}\n#setupModal .mode-options{display:flex;flex-direction:column;gap:10px;margin-bottom:20px}\n#setupModal .mode-option{background:rgba(255,255,255,0.02);border:2px solid rgba(255,255,255,0.06);border-radius:12px;padding:14px 16px;cursor:pointer;text-align:left;transition:all 0.3s;display:flex;align-items:center;gap:12px}\n#setupModal .mode-option.active{background:rgba(200,160,96,0.1);border-color:#c8a060}\n#setupModal .mode-icon{font-size:24px;width:36px;text-align:center}\n#setupModal .mode-info{flex:1}\n#setupModal .mode-name{font-size:15px;color:#c8d0e0;font-weight:500}\n#setupModal .mode-desc{font-size:11px;color:#6a7a9a;margin-top:2px}\n#setupModal .api-key-area{display:none;margin-bottom:16px;padding:12px;background:rgba(255,255,255,0.02);border-radius:8px}\n#setupModal .api-key-area.show{display:block}\n#setupModal .api-key-area input{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:6px;padding:8px 10px;color:#b8c0d0;font-size:13px;font-family:inherit;outline:none;margin-bottom:6px}\n#setupModal .btn-start-adventure{background:linear-gradient(135deg,#4a3a2a,#2a1a1a);border:1px solid rgba(200,176,144,0.3);border-radius:30px;padding:12px 36px;font-size:16px;color:#c8b090;cursor:pointer;font-family:inherit;letter-spacing:3px;transition:all 0.3s;width:100%;margin-top:8px}\n#setupModal .btn-start-adventure:disabled{opacity:0.4;cursor:not-allowed}\n#setupModal .saved-mode-info{font-size:10px;color:#5a6a7a;margin-top:8px}\n";
html = html.replace("</style>", css + "</style>"); c++;

// STEP 2: Load ai_event_pack.js
html = html.replace("<script>", "<script src=\"ai_event_pack.js\"></script>\n<script>"); c++;

// STEP 3: Modal HTML
const mhtml = "\n<div id=\"setupModal\"><div class=\"modal-card\"><div class=\"modal-title\">选择游戏模式</div><div class=\"mode-options\"><div class=\"mode-option\" data-mode=\"template\"><div class=\"mode-icon\">&#x1F3DB;</div><div class=\"mode-info\"><div class=\"mode-name\">经典模板</div><div class=\"mode-desc\">内置事件模板，无需联网</div></div></div><div class=\"mode-option\" data-mode=\"api\"><div class=\"mode-icon\">&#x1F916;</div><div class=\"mode-info\"><div class=\"mode-name\">AI 实时生成</div><div class=\"mode-desc\">连接 OpenAI API，需输入 Key</div></div></div><div class=\"mode-option\" data-mode=\"free_ai\"><div class=\"mode-icon\">&#x2728;</div><div class=\"mode-info\"><div class=\"mode-name\">AI 体验版</div><div class=\"mode-desc\">免费体验 AI 叙事</div></div></div></div><div class=\"api-key-area\" id=\"apiKeyArea\"><input type=\"password\" id=\"modalApiKeyInput\" placeholder=\"输入 OpenAI API Key\"><div style=\"font-size:10px;color:#5a6a7a\">仅保存在本地</div></div><button class=\"btn-start-adventure\" id=\"startAdventureBtn\" disabled>开 始 冒 险</button><div class=\"saved-mode-info\" id=\"savedModeInfo\"></div></div></div>\n";
html = html.replace("<div id=\"gameContent\">", "<div id=\"gameContent\">" + mhtml); c++;

// STEP 4: Gear icon
html = html.replace('<span class="skills-mini" id="skillsDisplay">', '<span id="modeLabel" style="font-size:10px;color:#5a6a7a;margin-right:4px"></span><span style="cursor:pointer;font-size:14px;color:#5a6a7a" id="settingsGear" title="设置">&#x2699;</span><span class="skills-mini" id="skillsDisplay">'); c++;

// STEP 5: Setup modal JS
const setupJS = "\nvar _selectedMode = null;\nfunction showSetupModal(){var m=document.getElementById('setupModal');if(m)m.style.display='flex';var sm=localStorage.getItem('roguelike_setup_mode');var sk=localStorage.getItem('roguelike_api_key');var info=document.getElementById('savedModeInfo');if(sm){var mn={template:'经典模板',api:'AI实时生成',free_ai:'AI体验版'};info.textContent='上次使用: '+mn[sm];var opt=document.querySelector('.mode-option[data-mode=\"'+sm+'\"]');if(opt){document.querySelectorAll('.mode-option').forEach(function(o){o.classList.remove('active')});opt.classList.add('active');_selectedMode=sm;var btn=document.getElementById('startAdventureBtn');if(btn)btn.disabled=false;if(sm==='api'&&sk){document.getElementById('modalApiKeyInput').value=sk;document.getElementById('apiKeyArea').classList.add('show')}else if(sm==='api'){document.getElementById('apiKeyArea').classList.add('show');if(btn)btn.disabled=true}}}else{info.textContent=''}}\nfunction hideSetupModal(){var m=document.getElementById('setupModal');if(m)m.style.display='none'}\nfunction selectMode(){document.querySelectorAll('.mode-option').forEach(function(o){o.classList.remove('active')});this.classList.add('active');_selectedMode=this.dataset.mode;var aa=document.getElementById('apiKeyArea');var btn=document.getElementById('startAdventureBtn');if(_selectedMode==='api'){aa.classList.add('show');var key=document.getElementById('modalApiKeyInput').value.trim();btn.disabled=!key}else{aa.classList.remove('show');btn.disabled=false}}\nfunction recheckApiKey(){var key=document.getElementById('modalApiKeyInput').value.trim();var btn=document.getElementById('startAdventureBtn');if(_selectedMode==='api')btn.disabled=!key}\nfunction confirmSetup(){if(!_selectedMode)return;localStorage.setItem('roguelike_setup_mode',_selectedMode);if(_selectedMode==='api'){var key=document.getElementById('modalApiKeyInput').value.trim();if(key){localStorage.setItem('openai_api_key',key);localStorage.setItem('roguelike_api_key',key)}}else{localStorage.removeItem('roguelike_api_key')}var mn={template:'经典模板',api:'AI实时',free_ai:'AI体验版'};var lbl=document.getElementById('modeLabel');if(lbl)lbl.textContent=mn[_selectedMode]||'';var ar=document.getElementById('apiKeyRow');if(ar)ar.style.display=_selectedMode==='api'?'block':'none';hideSetupModal()}";

html = html.replace(
  "document.addEventListener('DOMContentLoaded', function () {",
  setupJS + "\ndocument.addEventListener('DOMContentLoaded', function () {\n  showSetupModal();\n  document.querySelectorAll('.mode-option').forEach(function(el) { el.addEventListener('click', selectMode); });\n  document.getElementById('modalApiKeyInput').addEventListener('input', recheckApiKey);\n  document.getElementById('startAdventureBtn').addEventListener('click', confirmSetup);\n  document.getElementById('settingsGear').addEventListener('click', function() { showSetupModal(); });"
); c++;

// STEP 6: Modify generateEvent
const oldGen = "function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {\n    var isBattle = Math.random() < 0.35;";
const newGen = "async function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {\n    var mode = localStorage.getItem('roguelike_setup_mode') || 'template';\n    if (mode === 'free_ai' && typeof getRandomAIEvent === 'function') {\n      var _evt = getRandomAIEvent(floor, difficulty);\n      if (_evt) { _evt._aiGenerated = true; return scaleEvent(_evt, difficulty, floor, dynamicAdj); }\n    }\n    if (mode === 'api' && typeof AIModule !== 'undefined' && !AIModule.useMock()) {\n      try {\n        var _ctx = { player: player || {} };\n        if (player && player.skills) _ctx.player.skills = player.skills;\n        var _aiEvt = await AIModule.generateEvent(_ctx, difficulty, floor);\n        if (_aiEvt && _aiEvt.choices && _aiEvt.choices.length > 0) { _aiEvt._aiGenerated = true; return _aiEvt; }\n      } catch(e) {}\n    }\n    var isBattle = Math.random() < 0.35;";
html = html.replace(oldGen, newGen); c++;

// STEP 7: Simplify floorLoop
const oldFloor = "var event;\n      if (!AIModule.useMock()) {\n        try {\n          event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor);\n          if (event) event._aiGenerated = true;\n        } catch(e) {\n          event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n          if (event) event._aiGenerated = false;\n        }\n      } else {\n        event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n        if (event) event._aiGenerated = false;\n      }";
const newFloor = "var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n      if (event) event._aiGenerated = event._aiGenerated || false;";
html = html.replace(oldFloor, newFloor); c++;

// STEP 8: Simplify demoMode
const oldDemo = "var event;\n      if (!AIModule.useMock()) {\n        try { event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor); if (event) event._aiGenerated = true; } catch(e) { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }\n      } else { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }";
const newDemo = "var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n      if (event) event._aiGenerated = event._aiGenerated || false;";
html = html.replace(oldDemo, newDemo); c++;

// STEP 9: Start button check
html = html.replace(
  "document.getElementById('startBtn').addEventListener('click', async function () {",
  "document.getElementById('startBtn').addEventListener('click', async function () {\n    if (!localStorage.getItem('roguelike_setup_mode')) { showSetupModal(); return; }"); c++;

// STEP 10: Mode check in DOMContentLoaded
var dclBlock = html.indexOf("// Check saved API Key state");
if (dclBlock > 0) {
  const insert = "  // Check saved mode\n  var m = localStorage.getItem('roguelike_setup_mode');\n  if (m) {\n    var n2 = { template:'经典模板', api:'AI实时', free_ai:'AI体验版' };\n    var l2 = document.getElementById('modeLabel');\n    if (l2) l2.textContent = n2[m] || '';\n    var r2 = document.getElementById('apiKeyRow');\n    if (r2) r2.style.display = m === 'api' ? 'block' : 'none';\n  }\n";
  html = html.slice(0, dclBlock) + insert + html.slice(dclBlock); c++;
}

fs.writeFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", html, "utf8");
console.log("OK - All " + c + " modifications applied. Size: " + html.length);
