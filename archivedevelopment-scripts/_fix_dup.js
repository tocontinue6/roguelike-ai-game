var fs = require("fs");
var h = fs.readFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", "utf8");
// Remove the duplicate ai_event_pack.js script tag  
var oldVal = "<script src=\"ai_event_pack.js\"></script>\n<script src=\"ai_event_pack.js\"></script>";
var newVal = "<script src=\"ai_event_pack.js\"></script>";
h = h.replace(oldVal, newVal);
fs.writeFileSync("D:/AI_Work/Codex-Game(1)/outputs/roguelike_game.html", h, "utf8");
console.log("Fixed duplicate. Size: " + h.length);
