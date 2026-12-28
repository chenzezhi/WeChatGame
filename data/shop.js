'use strict';

/* ==================== 功能 ====================
 * 商店数据 —— 面板 + 「商店」标题。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来，变成对象数组。
 * 字段：image 图 / text 文字 / x y w h 区域（位置按轴，宽高各自轴）
 *       size 字号（比例，默认屏宽）/ color 文字颜色
 * 约定：键名一律英文；写 text 的行是文字，不写 image。
 * ==============================================*/

module.exports = [
  {
    name: 'shopBox',
    layer: 'ui',
    image: 'public/assets/shopBg.png',
    x: 0.01,
    y: 0.68,
    w: 0.98,
    h: 0.315,
  },
  {
    name: 'shopTitle',
    text: '商店',
    x: 0.40,
    y: 0.685,
    w: 0.20,
    h: 0.045,
    size: 0.045,
    color: '#ffffff',
  },
];
