'use strict';

/* ==================== 功能 ====================
 * 6/3 内部共享状态 —— 各子件读写同一份（只放数据，不放逻辑）。
 *
 * 怎么用：var state = require('./state.js'); state.cells / state.placed …
 * 约定：编排器（createObjects.js）负责填入口那几个（assets / rows / cells）；
 *       其余由子件自己维护；换项目这些名字都不用改。
 * ==============================================*/

module.exports = {
  assets: null,        // 素材仓库

  rows: [],            // 所有数据行
  cells: null,         // 棋盘格子（runtime 'cells' 同一份）

  walkers: [],         // 每帧要推进的东西（人物走动 / 怪物 / 子弹…）
  arrivedCell: 0,      // 人物这一帧到的格子编号（0 = 没到；每帧核对完清掉）
  campfireHp: 0,       // 篝火耐久（初值取 data/campfire.js 的 campfireRule.hp）
  monsters: [],        // 活着的怪物（开火找目标用）
  waveNo: 0,           // 现在第几波（0 = 没开战）
  spawnLeft: 0,        // 这一波还有几只没生成（触发表判「清波」用）
  itemsByName: {},     // 行名字 → 队列项

  rowOf: {},           // 行名字 → 行
  bySlotNames: {},     // slot → [名字]（同 slot 的行）
  dragGroups: {},      // 拖动 id → [矩形]
  dragNames: {},       // 拖动 id → [名字]（拖动带走的那几行）
  dragOf: {},          // 命中区名字 → 拖动 id
  kindOf: {},          // 拖动 id → 'shop' | 'cell'
  spots: [],           // 商店卡的命中区（比例）
  drags: {},           // 拖动 id → dragItem
  dragging: null,      // 正在拖的 id

  placed: {},          // 格子索引 → 卡
  cardById: {},        // 拖动 id → 卡
  cardSeq: 0,          // 给格子上的卡起拖动 id
  clearedSlots: {},    // 被买空的卡位（刷新时补回来）
  waveLabel: null,     // 波次文字在开战前的原文（清波后改回去）
};
