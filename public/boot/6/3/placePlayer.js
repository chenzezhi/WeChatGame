'use strict';

/* ==================== 功能 ====================
 * 人物位置 —— 站在第几格 → 人物的像素矩形。
 *
 * 怎么用：var placePlayer = require('./placePlayer.js');
 *         placePlayer.rectOf(row, img, cells);
 * 约定：底边中点落在 footPoint（格心 + drop）；宽 = imgW × 屏宽，高按原图比例。
 * ==============================================*/

var screen = require('../../2/setCoordinateBase.js');
var toPixels = require('./toPixels.js');
var footPoint = require('./footPoint.js');

// 算人物矩形
// row   - 数据行：imgW 宽、cell 第几格、drop 往下挪
// img   - 人物原图，拿原始宽高算高
// cells - 棋盘格子列表（按字符图顺序，从 1 开始）
function rectOf(row, img, cells) {
  if (!cells) throw new Error('[scene] ' + row.name + ': no board cells yet');

  var cell = cells[row.cell - 1];
  if (!cell) throw new Error('[scene] ' + row.name + ': no cell ' + row.cell);

  var w = Math.round(row.imgW * screen.screenW);
  var h = Math.round(w * img.height / img.width);
  var p = footPoint.of(cell.rect, row.drop);

  return toPixels.snap({ x: p.x - w / 2, y: p.y - h, w: w, h: h });
}

module.exports = {
  rectOf: rectOf,
};
