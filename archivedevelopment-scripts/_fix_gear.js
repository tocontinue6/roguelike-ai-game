var fs = require("fs");
var h = fs.readFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", "utf8");

// Fix the broken gear event listener
var pattern1 = "settingsGear').addEventListener('click', function() { UIBinding.init";
var replacement1 = "settingsGear').addEventListener('click', function() { showSetupModal(); });\n  UIBinding.init";
h = h.replace(pattern1, replacement1);

fs.writeFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", h, "utf8");
console.log("Fixed. Size:", h.length);

// Verify
var idx = h.indexOf("settingsGear");
if (idx > 0) console.log(h.substring(idx, idx+110));
