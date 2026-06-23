/**
 * WorldDegradationModel.js
 */
const WorldDegradationModel = (() => {
  const CORRUPTION_STAGES = [
    { tone: "稳定", stage: "探索", corruptionLevel: 0, corruptionIcon: "", description: "世界是可知的。", flavorSuffix: [] },
    { tone: "诡异", stage: "异变", corruptionLevel: 1, corruptionIcon: "◇", description: "世界开始出现异常。", flavorSuffix: [] },
    { tone: "崩坏", stage: "崩坏", corruptionLevel: 2, corruptionIcon: "◇★", description: "现实不再可靠。", flavorSuffix: [] },
    { tone: "疯狂", stage: "不可理解", corruptionLevel: 3, corruptionIcon: "☆★", description: "世界的底层逻辑正在暴露。", flavorSuffix: [] },
    { tone: "时间错乱", stage: "时间错乱", corruptionLevel: 4, corruptionIcon: "☆✦", description: "世界不再可信。", flavorSuffix: [] },
  ];
  function calculate(floor, pt, dc) { return Math.min(4, Math.floor(floor/3) + Math.min(1,Math.floor(dc/5)) + Math.min(1,Math.floor(pt/600))); }
  function generateWorldFlavor(floor, dc, wn) { var cl=calculate(floor,0,dc); var s=CORRUPTION_STAGES[cl]||CORRUPTION_STAGES[0]; return getBaseFlavor(floor,wn) + (s.flavorSuffix.length>0 ? " " + s.flavorSuffix[Math.floor(Math.random()*s.flavorSuffix.length)] : ""); }
  function getBaseFlavor(floor, wn) { var t="exploration"; if(floor>=12) t="timeline_corruption"; else if(floor>=8) t="madness"; else if(floor>=4) t="aberration"; var p=WORLD_FLAVOR_POOLS[t]||WORLD_FLAVOR_POOLS.exploration; return p[Math.floor(Math.random()*p.length)]; }
  function getWorldState(floor, pt, dc) { var cl=calculate(floor,pt,dc); var s=CORRUPTION_STAGES[cl]||CORRUPTION_STAGES[0]; return { worldFlavor: generateWorldFlavor(floor,dc,""), corruptionLevel: cl, narrativeTone: s.tone, worldEvolution: {stage:s.stage,descriptionShift:s.description}, corruptionIcon: s.corruptionIcon }; }
  var WORLD_FLAVOR_POOLS = {
    exploration: [
      "古老石路覆盖着青苔，脚步在石板上回响。",
      "小路消失在薄雾中，尽头隐约有灯光闪烁。",
      "风穿过树梢，带来远方篝火的气息。",
      "溪水在石缝间流淌，声音清脆而孤独。",
      "遗弃的营地里，篝火余烬仍有温度。",
    ],
    aberration: [
      "墙壁上的苔藓正以肉眼可见的速度变成暗紫色。",
      "天空泛着病态的绿色，云层像血管一样蔓延。",
      "你脚下的土地在呼吸——一涨一缩，就像某种巨物的肺部。",
      "树木的枝条指向同一个方向，像是被什么东西牵引。",
      "空气中有细碎的、不属于这个世界的嗡鸣声。",
    ],
    despair: [
      "黑暗在无孔不入地蔓延，连火把的光都开始退缩。",
      "物体在发光——但没有影子，仿佛照亮它们的是另一个世界的光源。",
      "脚步声在空荡的走廊里回荡，但回声比你的脚步慢了半拍。",
      "墙上的裂缝中渗出黑色的液体，它在沿着墙根向你爬来。",
      "你闻到空气中有一股甜腻的腐烂味道，但周围没有任何尸体。",
    ],
    madness: [
      "树根从天空往地里生长，重力在这里失去了方向。",
      "重力在这个区域发生了倾斜——你不得不倾斜身体才能保持直立。",
      "你看到自己的影子在独立行动，它走到墙角消失了。",
      "石头在低声重复你刚才说过的话，但语序是颠倒的。",
      "空气中的尘埃组成了你无法理解的符号，然后突然散开——像是被你看到了不该看的东西。",
    ],
    timeline_corruption: [
      "因果关系在这里不再成立。原因和结果可以相互颠倒。",
      "文字在页面上蠕动，拒绝被阅读。",
      "你看到几分钟前的自己从前方走来，你们对视了一眼，然后擦肩而过。",
      "时间像一张被揉皱的纸，有些地方折叠在了一起。",
      "这个世界的语言正在退化——你发现自己开始用同一种语法思考所有事物。",
      "墙壁上的影子在倒流，光线从缝隙中流向光源。",
    ],
  };
  return { calculate, generateWorldFlavor, getWorldState, getBaseFlavor };
})();
if(typeof module!=="undefined"&&module.exports){module.exports=WorldDegradationModel;}
