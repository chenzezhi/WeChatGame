'use strict';

/* ==================== 功能 ====================
 * 棋盘数据 —— 3×3 格子，中间的 '.' 是空位（篝火在那儿）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来，变成对象数组。
 * 字段：name 名字 / image 图集大图 / frames 帧表名（config/atlas/index.js 里登记的名字）
 *       x y w h 棋盘区域（左上角 + 宽高，屏幕比例）
 *       h 要让格子不被拉扁：格子图是 120x120，所以 h*w屏高 要等于 w*w屏宽
 *       gap 格子间距（占每格的比例）
 *       layout 字符图，每项一行；字符在 cells 里查不到就是空位
 *       cells 字符 → 帧名
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = [
  {
    name: 'board',
    image: 'public/assets/合图/gameMap.png',
    frames: 'map',
    x: 0.128,
    y: 0.2525,
    w: 0.75,
    h: 0.345,
    gap: 0.12,
    layout: ['ggg', 'g.g', 'ggg'],
    cells: { g: 'gridBg1' },
    part: 'field',
  },
];
