'use strict';

/* ==================== 功能 ====================
 * 帧动画 —— 帧名模板 + 数量 + 每秒几帧 → 任何时刻该画哪一帧。
 *
 * 怎么用：var a = frameAnim.create({ frame: '火*', count: 12, fps: 8 });
 *         a.at(Date.now())    → '火7'
 * 约定：模板里的 * 换成 1..count；循环播；
 *       不认识"篝火"，只认帧名和帧速；参数不合法直接报错。
 * ==============================================*/

// 建一个帧动画
// opt - { frame: '火*', count: 12, fps: 8 }  或  { names: ['火1', …], fps: 8 }
// 返回 { at(ms) → 帧名 }
function create(opt) {
  if (!opt || !(opt.fps > 0)) throw new Error('[frameAnim] bad fps: ' + (opt && opt.fps));

  var names = [];

  if (opt.names && opt.names.length) {
    names = opt.names.slice();
  } else {
    if (!opt.frame || !(opt.count > 0)) throw new Error('[frameAnim] bad frame/count');

    for (var i = 0; i < opt.count; i++) {
      names.push(String(opt.frame).replace('*', i + 1));
    }
  }

  var fps = opt.fps;

  // 某一时刻该画哪一帧
  // ms - 毫秒（Date.now() 那种）
  function at(ms) {
    var i = Math.floor(ms / 1000 * fps) % names.length;
    if (i < 0) i += names.length;
    return names[i];
  }

  return { at: at };
}

module.exports = {
  create: create,
};
