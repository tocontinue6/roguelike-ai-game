var fs = require("fs");
var h = fs.readFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", "utf8");

// Find the setup modal JS section boundaries
var setupStart = h.indexOf("var _selectedMode = null;");
var setupEnd = h.indexOf("document.addEventListener('DOMContentLoaded'", setupStart);

if (setupStart > 0 && setupEnd > 0) {
  var before = h.substring(0, setupStart);
  var after = h.substring(setupEnd);
  
  // Remove the old registrations inside DOMContentLoaded handler
  var dclIdx = after.indexOf("DOMContentLoaded', function () {");
  if (dclIdx >= 0) {
    var dclBefore = after.substring(0, dclIdx);
    var dclBody = after.substring(dclIdx);
    
    // Remove the old showSetupModal call and event registrations
    // Find them by looking for the pattern
    var regStart = dclBody.indexOf("showSetupModal();");
    var regEnd = dclBody.indexOf("UIBinding.init(null)");
    
    if (regStart >= 0 && regEnd > regStart) {
      var cleanDcl = dclBody.substring(0, regStart) +
        "\n  showSetupModal();\n" +
        "  document.querySelectorAll('.mode-option').forEach(function(el){el.addEventListener('click',handleModeClick);});\n" +
        "  document.getElementById('modalApiKeyInput').addEventListener('input', recheckApiKey);\n" +
        "  document.getElementById('startAdventureBtn').addEventListener('click', confirmSetup);\n" +
        "  document.getElementById('settingsGear').addEventListener('click', function(){showSetupModal();});\n" +
        dclBody.substring(regEnd);
      after = dclBefore + cleanDcl;
    }
  }
  
  var cleanSetupJS =
"var _selectedMode = null;\n" +
"\n" +
"function showSetupModal() {\n" +
"  try {\n" +
"    var modal = document.getElementById('setupModal');\n" +
"    if (modal) modal.style.display = 'flex';\n" +
"    var savedMode = localStorage.getItem('roguelike_setup_mode');\n" +
"    var savedKey = localStorage.getItem('roguelike_api_key');\n" +
"    var info = document.getElementById('savedModeInfo');\n" +
"    if (!info) return;\n" +
"    if (savedMode) {\n" +
"      var names = {template:'经典模板', api:'AI实时生成', free_ai:'AI体验版'};\n" +
"      info.textContent = '上次使用: ' + (names[savedMode] || savedMode);\n" +
"      if (savedMode === 'api' && savedKey) info.textContent += ' (Key已保存)';\n" +
"      var opt = document.querySelector('.mode-option[data-mode=\"' + savedMode + '\"]');\n" +
"      if (opt) {\n" +
"        document.querySelectorAll('.mode-option').forEach(function(o){o.classList.remove('active');});\n" +
"        opt.classList.add('active');\n" +
"        _selectedMode = savedMode;\n" +
"        var btn = document.getElementById('startAdventureBtn');\n" +
"        if (btn) btn.disabled = false;\n" +
"        if (savedMode === 'api') {\n" +
"          var area = document.getElementById('apiKeyArea');\n" +
"          if (area) area.classList.add('show');\n" +
"          if (savedKey) {\n" +
"            var inp = document.getElementById('modalApiKeyInput');\n" +
"            if (inp) inp.value = savedKey;\n" +
"          } else if (btn) {\n" +
"            btn.disabled = true;\n" +
"          }\n" +
"        }\n" +
"      }\n" +
"    } else {\n" +
"      info.textContent = '';\n" +
"    }\n" +
"  } catch(e) { console.error('[setup] show error:', e); }\n" +
"}\n" +
"\n" +
"function hideSetupModal() {\n" +
"  var modal = document.getElementById('setupModal');\n" +
"  if (modal) modal.style.display = 'none';\n" +
"}\n" +
"\n" +
"function handleModeClick(e) {\n" +
"  try {\n" +
"    var option = e.currentTarget;\n" +
"    document.querySelectorAll('.mode-option').forEach(function(o){o.classList.remove('active');});\n" +
"    option.classList.add('active');\n" +
"    _selectedMode = option.getAttribute('data-mode');\n" +
"    console.log('[setup] Selected mode:', _selectedMode);\n" +
"    var area = document.getElementById('apiKeyArea');\n" +
"    var btn = document.getElementById('startAdventureBtn');\n" +
"    if (!btn) { console.error('[setup] Btn not found!'); return; }\n" +
"    if (_selectedMode === 'api') {\n" +
"      if (area) area.classList.add('show');\n" +
"      var key = document.getElementById('modalApiKeyInput').value.trim();\n" +
"      btn.disabled = (key === '');\n" +
"    } else {\n" +
"      if (area) area.classList.remove('show');\n" +
"      btn.disabled = false;\n" +
"    }\n" +
"    console.log('[setup] Btn disabled:', btn.disabled);\n" +
"  } catch(e) { console.error('[setup] click error:', e); }\n" +
"}\n" +
"\n" +
"function recheckApiKey() {\n" +
"  try {\n" +
"    var key = document.getElementById('modalApiKeyInput').value.trim();\n" +
"    var btn = document.getElementById('startAdventureBtn');\n" +
"    if (_selectedMode === 'api' && btn) btn.disabled = (key === '');\n" +
"  } catch(e) { console.error('[setup] recheck error:', e); }\n" +
"}\n" +
"\n" +
"function confirmSetup() {\n" +
"  try {\n" +
"    if (!_selectedMode) return;\n" +
"    localStorage.setItem('roguelike_setup_mode', _selectedMode);\n" +
"    if (_selectedMode === 'api') {\n" +
"      var key = document.getElementById('modalApiKeyInput').value.trim();\n" +
"      if (key) {\n" +
"        localStorage.setItem('openai_api_key', key);\n" +
"        localStorage.setItem('roguelike_api_key', key);\n" +
"      }\n" +
"    } else {\n" +
"      localStorage.removeItem('roguelike_api_key');\n" +
"    }\n" +
"    var names = {template:'经典模板', api:'AI实时', free_ai:'AI体验版'};\n" +
"    var label = document.getElementById('modeLabel');\n" +
"    if (label) label.textContent = names[_selectedMode] || '';\n" +
"    var row = document.getElementById('apiKeyRow');\n" +
"    if (row) row.style.display = (_selectedMode === 'api') ? 'block' : 'none';\n" +
"    hideSetupModal();\n" +
"  } catch(e) { console.error('[setup] confirm error:', e); }\n" +
"};\n";

  h = before + cleanSetupJS + after;
  fs.writeFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", h, "utf8");
  console.log("OK - Setup modal JS rewritten. Size: " + h.length);
} else {
  console.log("FAIL - Could not find boundaries. start=" + setupStart + " end=" + setupEnd);
}
