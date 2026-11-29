'use strict';

/* ==================== 功能 ====================
 * 怪物配置 —— 精灵图 + 各类型的体型和动作
 *
 * 精英怪和首领用精灵图（会走、会啃篝火），普通小怪还是代码画的形状。
 * 图集来自 Cocos：一张 png + 一份 json，帧名自带动作和帧号。
 * ==============================================*/

/* ==================== 用法 ====================
 * const MONSTER = require('../config/monster.js');
 * MonsterSheet.load(MONSTER);
 * ==============================================*/

module.exports = {
  // 图集数据与图片（相对包根）
  json: 'src/assets/合图/怪物精灵图.json',
  png: 'src/assets/合图/怪物精灵图.png',

  // 每帧停留多久，单位毫秒（越小动得越快）
  frameMs: 100,

  /* 哪一类怪用哪套动作
   * walk - 在路上走
   * atk  - 走到篝火旁攻击
   * 名字必须和 json 里的帧名前缀一致（不带最后的 _帧号）
   */
  actions: {
    normal: { walk: '9591-walk1', atk: '9591-atk1' },
    elite: { walk: '9591-walk1', atk: '9591-atk1' },
    boss: { walk: '9591-walk2', atk: '9591-atk2' },
  },

  /* 体型：占格子宽度的比例
   * 首领特意做得很大，一眼能看出是 BOSS
   */
  size: {
    normal: 0.55,
    elite: 0.85,
    boss: 1.8,
  },

  // 精灵图是否水平翻转（美术朝左就设 true）
  flipX: false,

  /* ★ 插槽：BOSS 来袭横幅
   * bossBanner            - 图片路径，留空就不画
   * bossBannerTopRatio    - 横幅中心距屏幕顶部的比例（0.14 = 屏幕 14% 处）
   * bossBannerWidthRatio  - 横幅宽度占屏幕宽度的比例
   *
   * 有 BOSS 在场时才显示，位置往下留了空间，不会和左上角银币打架。
   */
  bossBanner: '',

  /* 图集帧名：gameMap 图集里那张「BOSS 来袭」
   * 填了就用图集帧（优先），留空才看 bossBanner 的图片路径
   */
  bossBannerFrame: 'drawMapAni',
  bossBannerTopRatio: 0.167,
  bossBannerWidthRatio: 0.5,   // 宽度占屏幕比例（0.7 = 七成屏宽，完整可见）   // 宽度占屏幕比例（1.2 = 比屏幕宽，左右会切一点）

  // 横幅显示总时长，单位毫秒（最后 0.4 秒淡出）
  bossBannerMs: 3000,

  // 出现时左右摇摆的时长，单位毫秒
  bossBannerShakeMs: 1500,
};
