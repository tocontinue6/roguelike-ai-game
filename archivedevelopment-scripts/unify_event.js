const fs = require('fs');
let html = fs.readFileSync('D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html', 'utf8');
html = html.replace(/\r\n/g, '\n');

// 1. Replace EventSystem.generateEvent
const oldGen = '  function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {\n    var isBattle = Math.random() < 0.35;\n    if (isBattle) {\n      return generateBattleEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);\n    }\n    return buildThemeEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);\n  }';

const newGen = '  async function generateEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx) {\n    var mode = localStorage.getItem(\'roguelike_setup_mode\') || \'template\';\n    if (mode === \'free_ai\' && typeof getRandomAIEvent === \'function\') {\n      var evt = getRandomAIEvent(floor, difficulty);\n      if (evt) { evt._aiGenerated = true; return scaleEvent(evt, difficulty, floor, dynamicAdj); }\n    }\n    if (mode === \'api\' && typeof AIModule !== \'undefined\' && !AIModule.useMock()) {\n      try {\n        var evt = await AIModule.generateEvent(player, difficulty, floor);\n        if (evt) { evt._aiGenerated = true; return evt; }\n      } catch(e) {}\n    }\n    var isBattle = Math.random() < 0.35;\n    if (isBattle) {\n      var evt = generateBattleEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);\n      evt._aiGenerated = false; return evt;\n    }\n    var evt = buildThemeEvent(difficulty, floor, player, dynamicAdj, worldMemoryCtx);\n    evt._aiGenerated = false; return evt;\n  }';

html = html.replace(oldGen, newGen);
console.log('1. Updated EventSystem.generateEvent');

// 2. Replace floorLoop event generation
const oldFloor = '      // AI event generation based on setup mode\n      var event;\n      var _setupMode = localStorage.getItem("roguelike_setup_mode") || "template";\n      if (_setupMode === "api" && !AIModule.useMock()) {\n        try {\n          event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor);\n          if (event) event._aiGenerated = true;\n        } catch(e) {\n          event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n          if (event) event._aiGenerated = false;\n        }\n      } else if (_setupMode === \'free_ai\' && typeof getRandomAIEvent === \'function\') {\n        event = getRandomAIEvent(gs.floor, gs.difficulty);\n        if (event) event._aiGenerated = true;\n        if (!event) {\n          event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n          if (event) event._aiGenerated = false;\n        }\n      } else {\n        event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n        if (event) event._aiGenerated = false;\n      }';

const newFloor = '      var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);';

html = html.replace(oldFloor, newFloor);
console.log('2. Simplified floorLoop event generation');

// 3. Replace demoMode event generation
const oldDemo = '    var event;\n    var _setupMode = localStorage.getItem("roguelike_setup_mode") || "template";\n    if (_setupMode === "api" && !AIModule.useMock()) {\n        try { event = await AIModule.generateEvent(gs.getContext(), gs.difficulty, gs.floor); if (event) event._aiGenerated = true; } catch(e) { event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx); if (event) event._aiGenerated = false; }\n      } else if (_setupMode === \'free_ai\' && typeof getRandomAIEvent === \'function\') {\n        event = getRandomAIEvent(gs.floor, gs.difficulty);\n        if (event) event._aiGenerated = true;\n        if (!event) {\n          event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n          if (event) event._aiGenerated = false;\n        }\n      } else {\n        event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);\n        if (event) event._aiGenerated = false;\n      }';

const newDemo = '    var event = await EventSystem.generateEvent(gs.difficulty, gs.floor, gs.getContext(), diffAdj, worldMemoryCtx);';

html = html.replace(oldDemo, newDemo);
console.log('3. Simplified demoMode event generation');

fs.writeFileSync('D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html', html, 'utf8');
console.log('Saved!');
