'use strict';

/* ==================== 功能 ====================
 * 战斗与商店的全局数值 —— 全部照抄旧项目 test/public/config/combat.js
 *
 * 为什么集中在这里：这些数决定手感，一处改完全场生效。
 * ==============================================*/

module.exports = {
  // ── 资源与耐久
  coins: 10000,          // 初始银币（旧项目就是这个数）
  cellHp: 100,           // 篝火耐久
  maxLevel: 5,           // 武器最高等级

  // ── 刷新
  refreshCost: 15,
  refreshCostBase: 15,
  refreshCostStep: 1,

  // ── 抽卡权重（按武器名）
  weaponWeights: { arrow: 26, axe: 20, spear: 16, staff: 12, blade: 8, heart: 10, boost: 8 },

  // ── 商店等级权重：1 级恒 100，每有 1 张 N 级卡给 N 级加 rate[N]，5 级永不刷
  levelUnlockRate: [0, 4, 3, 2, 1],
  levelWeightCap: 80,
  buyMarkup: 1.2,        // 2 级以上的加价倍率

  // ── 怪物
  spawnMargin: 220,      // 屏幕外多远生成
  hitRadius: 30,         // 子弹命中半径
  bulletLifeMs: 12000,
  monsterSizeRatio: 0.5, // 怪物体型 = 格子宽 × 这个
  bossSpeedMul: 0.55,    // boss 移动速度倍率

  // ── 波次
  waveClearBase: 10,     // 第 1 波通关奖励 10，之后 +1
  waveBase: 4,           // 每波数量 = base + (n-1) × add
  waveAdd: 2.2,
  hpGrowth: 1.18,        // 血量每波放大
  speedGrowth: 1.02,     // 移速每波放大
  eliteFrom: 3,          // 第 3 波开始出精英
  bossEvery: 5,          // 每 5 波一个 boss

  // ── 篝火 / 子弹尺寸
  campfireRadiusRatio: 0.45,   // 篝火受击半径 = 格子宽 × 这个
  campfireSizeRatio: 1,
  bulletScale: 0.42,

  // ── 旋刃
  spinShotGapMs: 1000,
  spinChargeMs: 1000,    // 蓄力多久（0 = 边飞边变大）
  spinHitCdMs: 600,

  // ── 卖出
  sellRatio: 0.8,

  // ── 发射节奏
  shotGapMs: 70,         // 多发之间的间隔
  battleZoom: 0.5,       // 战斗时画面缩到 50%

  // ── 宝箱（抽奖）
  chests: [
    { label: '初级', price: 30, weights: [66, 24, 8, 2, 0] },
    { label: '中级', price: 60, weights: [38, 34, 20, 6, 2] },
    { label: '高级', price: 100, weights: [10, 28, 34, 20, 8] },
  ],
  gachaRollMs: 1400,

  // ── 功能卡
  healCdMs: 1500,
  speedCdMs: 2000,

  debugShell: false,
};
