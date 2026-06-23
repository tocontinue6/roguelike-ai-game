import sys
sys.stdout.reconfigure(encoding='utf-8')
path = 'D:\\AI_Work\\Codex-Game(1)\\outputs\\roguelike_game.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

init_code = '''
// === Game Initialization ===
document.addEventListener('DOMContentLoaded', function () {
  UIBinding.init(null);
  var _profile = PlayerProfile.load();
  var ctx = PlayerProfile.getContext(_profile);
  if (ctx.totalRuns > 0) {
    document.getElementById('eventTitle').textContent = 'Welcome back, warrior';
    document.getElementById('introText').innerHTML = 'Runs: ' + ctx.totalRuns + ' | Win rate: ' + Math.round(ctx.winRate * 100) + '%<br>Avg Floor: ' + ctx.avgFloorReached + ' | Style: ' + ctx.mostUsedStyle;
  }
  var currentDifficulty = 'normal';
  document.querySelectorAll('.btn-diff').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.btn-diff').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      currentDifficulty = btn.getAttribute('data-diff');
    });
  });
  document.getElementById('startBtn').addEventListener('click', async function () {
    document.querySelectorAll('.btn-diff').forEach(function(b) { b.style.display = 'none'; });
    try { await window.startGame(currentDifficulty); } catch(e) { console.error(e); UIBinding.addLog('Error: ' + (e.message || 'unknown')); }
  });
  document.getElementById('demoBtn').addEventListener('click', async function () {
    document.querySelectorAll('.btn-diff').forEach(function(b) { b.style.display = 'none'; });
    try { await window.demoMode(); } catch(e) { console.error(e); UIBinding.addLog('Error: ' + (e.message || 'unknown')); }
  });
  var dh = document.getElementById('directorHeader');
  if (dh) dh.addEventListener('click', function() {
    var db = document.getElementById('directorBody');
    if (db) { db.classList.toggle('show'); dh.classList.toggle('show'); }
  });
  document.getElementById('exportPromptBtn').addEventListener('click', function() { if (typeof AIModule !== 'undefined' && AIModule.exportPromptLog) AIModule.exportPromptLog(); });
  document.getElementById('promptPanelClose').addEventListener('click', function() { document.getElementById('promptLogPanel').classList.remove('show'); });
  document.getElementById('promptPanelHeader').addEventListener('click', function(e) {
    if (e.target && e.target.classList.contains('panel-close')) return;
    var p = document.getElementById('promptLogPanel'); p.classList.toggle('show');
  });
});
window.refreshDirectorPanel = function() {
  var profile = PlayerProfile.load(); if (!profile) return;
  var ctx = PlayerProfile.getContext(profile);
  var rp = DynamicContentDirector.generateRunProfile(ctx);
  var sm = { aggressive: 'Aggressive', balanced: 'Balanced', defensive: 'Defensive' };
  var rpct = Math.round((ctx.preferredRisk || 0.5) * 100);
  var rl = rpct >= 70 ? 'High Risk(' + rpct + '%)' : rpct >= 40 ? 'Medium(' + rpct + '%)' : 'Conservative(' + rpct + '%)';
  function se(id, t) { var el = document.getElementById(id); if (el) el.textContent = t; }
  se('dirStyle', sm[ctx.mostUsedStyle] || 'Balanced');
  se('dirRisk', rl);
  se('dirAvgFloor', 'Floor ' + (ctx.avgFloorReached || 1));
  se('dirDeathCauses', (ctx.deathCauses && ctx.deathCauses.length > 0) ? ctx.deathCauses.join(', ') : 'None');
  se('dirTheme', rp.recommendedTheme || 'Default');
  se('dirEnemyBias', rp.difficultyAdjustment.enemyBias || 'Normal');
  se('dirRewardBias', rp.difficultyAdjustment.rewardBias || 'Balanced');
  se('dirRiskBias', rp.difficultyAdjustment.riskBias || 'Standard');
  se('dirTone', rp.narrativeTone || 'Explore');
  se('dirNarrative', 'Based on your history...');
};
'''

content = content.replace('</script>', init_code + '\n</script>')
with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Init code added. Size:', len(content))