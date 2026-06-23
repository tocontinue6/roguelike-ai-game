var fs = require("fs");
var h = fs.readFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", "utf8");

// Find ALL duplicates and fix them
// 1. Find the SECOND setupModal HTML (the duplicate one)
var first = h.indexOf('id="setupModal"');
var second = h.indexOf('id="setupModal"', first + 30);
if (second > 0) {
  // Find the end of the duplicate setupModal
  // It ends at the next "<div id="worldStatusPanel">"
  var endDup = h.indexOf('<div id="worldStatusPanel">', second);
  if (endDup > 0) {
    // Also need to include everything between them
    // The duplicate is: from second to endDup
    var dupContent = h.substring(second - 4, endDup); // include "div " prefix
    console.log("Removing duplicate setupModal, length: " + dupContent.length);
    h = h.replace(dupContent, "");
  }
}

// 2. Find the SECOND modeLabel and settingsGear
var countML = (h.match(/id="modeLabel"/g) || []).length;
var countSG = (h.match(/id="settingsGear"/g) || []).length;
console.log("modeLabel count after fix: " + countML);
console.log("settingsGear count after fix: " + countSG);

fs.writeFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", h, "utf8");
console.log("Fixed duplicates. Size: " + h.length);
