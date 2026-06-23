const fs = require('fs');
let html = fs.readFileSync('D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html', 'utf8');
html = html.replace(/\r\n/g, '\n');

// 1. Remove apiKeyRow div from HTML
html = html.replace(
  '<div id="apiKeyRow" style="text-align:center;padding:0 28px 14px" class="api-key-row">\n  <input type="password" id="apiKeyInput" placeholder="\u8f93\u5165 OpenAI API Key\uff08\u53ef\u9009\uff0c\u7559\u7a7a\u4f7f\u7528\u6a21\u677f\uff09" style="width:65%;max-width:260px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:6px;padding:6px 10px;color:#b8c0d0;font-size:12px;font-family:inherit;outline:none;vertical-align:middle">\n  <button id="saveApiKeyBtn" style="background:rgba(100,160,200,0.15);border:1px solid rgba(100,160,200,0.25);border-radius:6px;padding:5px 12px;color:#80b0d0;font-size:11px;cursor:pointer;font-family:inherit;vertical-align:middle">\u4fdd\u5b58\u5bc6\u94a5</button>\n  <div style="margin-top:4px"><span id="apiKeyStatus" style="font-size:10px;color:#5a6a7a"></span></div>\n</div>',
  ''
);
console.log('1. Removed apiKeyRow');

// 2. Remove duplicate showSetupModal (old version at ~line 5139)
const oldShow = 'function showSetupModal() {\n  document.getElementById(\'setupModal\').classList.add(\'show\');\n  var saved = localStorage.getItem(\'roguelike_setup_mode\');\n  if (saved) { selectMode(saved); document.getElementById(\'modalFooter\').textContent = \'\u5f53\u524d\u6a21\u5f0f\uff1a\' + saved; }\n}';
html = html.replace(oldShow, '');
console.log('2. Removed duplicate showSetupModal');

// 3. Simplify DOMContentLoaded - always show modal
const oldDCL = '  var savedMode = localStorage.getItem(\'roguelike_setup_mode\');\n  var savedKey = localStorage.getItem(\'roguelike_api_key\') || localStorage.getItem(\'openai_api_key\');\n  if (!savedMode || (savedMode === \'api\' && !savedKey)) {\n    showSetupModal();\n  } else {\n    if (savedKey) { document.getElementById(\'apiKeyInput\').value = savedKey; }\n  }';
html = html.replace(oldDCL, '  showSetupModal();');
console.log('3. Updated DOMContentLoaded');

// 4. Remove saveApiKeyBtn handler
const oldBtn = '  var sb = document.getElementById(\'saveApiKeyBtn\');\n  if (sb) {\n    sb.addEventListener(\'click\', function() {\n      var key = document.getElementById(\'apiKeyInput\').value.trim();\n      if (key) {\n        localStorage.setItem(\'openai_api_key\', key);\n        document.getElementById(\'apiKeyStatus\').textContent = \'\u2713 API Key \u5df2\u4fdd\u5b58\';\n      }\n    });\n  }';
html = html.replace(oldBtn, '');
console.log('4. Removed saveApiKeyBtn handler');

fs.writeFileSync('D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html', html, 'utf8');
console.log('Saved!');
