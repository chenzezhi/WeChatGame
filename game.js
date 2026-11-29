'use strict';

/* ============================================================================
 *  微信小游戏入口 —— 只做「装配 + 启动」，不写任何游戏逻辑
 * ============================================================================
 *
 *  一行一个步骤，从上往下就是启动顺序。
 *  真正的功能都在 public/ 里各自的模块里，这里只负责把它们接起来。
 * ==========================================================================*/

main();

// 启动顺序：先拿画布 → 画加载界面 → 拉资源分包 → 进游戏
function main() {
  try {
    // 0. 屏幕日志：手机上不开控制台也能看到关键信息
    var ScreenLog = require('./public/core/screen-log.js');
    ScreenLog.install();
    ScreenLog.setVisible(false);   // 屏幕日志：正式测试版关掉，调试时改回 true
    ScreenLog.push('[game] 开始启动');

    // 1. 引擎：require 进来时会调 wx.createCanvas()，那一次就是唯一的上屏画布
    var cax = require('./libs/cax.js');

    // 2. 舞台：无参构造走小游戏分支，内部直接复用那块上屏画布
    var stage = createStage(cax);

    // 3. 铺底色，后面所有内容都画在它上面
    paintBackground(cax, stage);

    // 4. 先把资源分包拉下来，加载完再进游戏
    //    （图片、音频、数据都在 src/assets 里，属于分包）
    loadAssets(stage, function () {
      boot(cax, stage);
    });
  } catch (e) {
    // 任何异常都把错误画到屏幕上，避免卡在微信启动页看不到原因
    showError(e);
  }
}

/**
 * 加载资源分包，完成后调 onDone。
 *
 * 分包配置在 game.json 的 subpackages 里（name: assets, root: src/assets/）。
 * 加载完成后 src/assets 下的文件路径不变，可以直接读。
 *
 * @param {Object} stage  - 用来画进度
 * @param {Function} onDone - 加载完成后的回调
 */
function loadAssets(stage, onDone) {
  var ScreenLog = require('./public/core/screen-log.js');

  // 老环境或开发者工具不支持分包时，直接往下走
  if (typeof wx === 'undefined' || !wx.loadSubpackage) {
    console.log('[game] 当前环境不支持分包，跳过加载');
    onDone();
    return;
  }

  ScreenLog.push('[game] 加载资源分包…');

  drawLoading(stage, '资源加载中', 0, false);

  var task = wx.loadSubpackage({
    name: 'assets',
    success: function () {
      console.log('[game] 资源分包加载完成');
      ScreenLog.push('[game] 分包加载完成');
      onDone();
    },
    fail: function (err) {
      var msg = (err && (err.errMsg || err.message)) || '未知错误';
      console.error('[game] 分包加载失败：' + msg);
      ScreenLog.push('[game] 分包失败：' + msg, true);
      drawLoading(stage, '资源加载失败，请退出重进', 0, true);
    },
  });

  // 有进度就实时画出来
  if (task && task.onProgressUpdate) {
    task.onProgressUpdate(function (res) {
      drawLoading(stage, '资源加载中', res.progress || 0, false);
    });
  }
}

/**
 * 在画布上直接画一行加载提示和一条进度条。
 * 不依赖任何资源，所以加载失败时也能显示。
 *
 * @param {Object} stage
 * @param {string} text    - 提示文字
 * @param {number} percent - 0~100
 * @param {boolean} isError - 是否错误态（红色）
 */
function drawLoading(stage, text, percent, isError) {
  var canvas = stage.canvas;
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var w = canvas.width;
  var h = canvas.height;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // 底色
  ctx.fillStyle = '#fefeff';
  ctx.fillRect(0, 0, w, h);

  // 文字
  var size = Math.max(12, Math.round(w * 0.05));
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isError ? '#c0392b' : '#2c3440';
  ctx.fillText(text, w / 2, h / 2 - size);

  // 进度条（错误态不画）
  if (!isError) {
    var barW = w * 0.6;
    var barH = Math.max(6, size * 0.4);
    var bx = (w - barW) / 2;
    var by = h / 2 + size * 0.4;

    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(bx, by, barW, barH);

    ctx.fillStyle = '#4a7ebb';
    ctx.fillRect(bx, by, barW * Math.max(0, Math.min(100, percent)) / 100, barH);

    // 百分比数字
    ctx.fillStyle = '#2c3440';
    ctx.font = Math.round(size * 0.7) + 'px sans-serif';
    ctx.fillText(Math.round(percent) + '%', w / 2, by + barH + size * 0.7);
  }

  ctx.restore();

  // 把屏幕日志也画上（左下角）
  require('./public/core/screen-log.js').drawInto(ctx, canvas);
}

/**
 * 真正的启动：场景装配 + 主循环。
 * 资源（分包）已就绪后才会被调用。
 *
 * @param {Object} cax
 * @param {Object} stage
 */
function boot(cax, stage) {
  try {
    // 1. 场景：所有渲染都从 demo.js 里的那一张表格来
    require('./public/core/demo.js').start({ cax: cax, stage: stage });

    // 2. 主循环
    startLoop(stage);

    // 打印启动成功，带上画布的物理像素尺寸
    console.log('[game] 启动，画布 ' + stage.canvas.width + 'x' + stage.canvas.height);
  } catch (e) {
    showError(e);
  }
}

/**
 * 创建舞台。
 * 注意必须无参：传 (w, h, canvas) 会走 Web 分支，传 4 个参数会走小程序分支，都跑不起来。
 *
 * @param {Object} cax
 * @returns {Object} stage
 */
function createStage(cax) {
  var stage = new cax.Stage();

  // 命中测试用矩形，比像素级检测快很多，也够用
  stage.hitAABB = true;

  return stage;
}

/**
 * 铺底色：一个铺满整个画布的深色矩形。
 *
 * @param {Object} cax
 * @param {Object} stage
 */
function paintBackground(cax, stage) {
  stage.add(new cax.Rect(stage.canvas.width, stage.canvas.height, { fillStyle: '#fefeff' }));
}

/**
 * 主循环：每帧只做一件事 —— 提交渲染。
 * cax 内部会清屏并重画整棵对象树。
 *
 * @param {Object} stage
 */
function startLoop(stage) {
  // 每帧回调的登记处，人物等会动的东西挂在这里
  var Ticker = require('./public/core/ticker.js');
  // 原生画布覆盖层：篝火 / 怪物 / 子弹 / 武器 / HUD 都在这里画
  var Overlay = require('./public/core/overlay.js');

  // 屏幕日志：画在最上层，方便手机上看
  var ScreenLog = require('./public/core/screen-log.js');
  Overlay.onDraw(function (ctx) {
    ScreenLog.drawInto(ctx, stage.canvas);
  }, 90);

  function frame() {
    // 先推进逻辑：会动的东西在这一步改坐标
    Ticker.tick();

    // 再提交这一帧（cax 会清屏并重画静态内容）
    stage.update();

    // 最后盖一层原生绘制，不会被 cax 清掉
    Overlay.paint(stage);

    // 请求下一帧，形成循环
    requestAnimationFrame(frame);
  }

  // 立刻启动第一帧
  frame();
}

/* ============================================================================
 *  兜底：任何异常都直接画在屏幕上
 *  否则一旦启动失败，用户只会看到微信启动页一直转圈，完全不知道原因
 * ==========================================================================*/

/**
 * @param {Error} error
 */
function showError(error) {
  // 拼出可读的错误文本，优先用调用栈，其次用消息，最后强转字符串
  var msg = (error && (error.stack || error.message)) || String(error);

  // 同时往控制台打一份，方便在开发者工具里复制
  console.error('[game] 启动失败：' + msg);

  try {
    // 取屏幕信息，用来建一块能画字的画布
    var info = wx.getSystemInfoSync();

    // 设备像素比
    var dpr = info.pixelRatio || 1;

    // 逻辑宽度
    var w = info.windowWidth || 375;

    // 逻辑高度
    var h = info.windowHeight || 667;

    // 建画布（如果前面已经建过，这里拿到的是离屏画布，但依然能用来显示错误）
    var canvas = wx.createCanvas();

    // 设置画布的物理像素宽
    canvas.width = Math.floor(w * dpr);

    // 设置画布的物理像素高
    canvas.height = Math.floor(h * dpr);

    // 拿 2D 上下文准备写字
    var ctx = canvas.getContext('2d');

    // 整体缩放，之后按逻辑像素写坐标即可
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 深红底色，一眼就能看出是报错界面
    ctx.fillStyle = '#1a0000';

    // 铺满整个屏幕
    ctx.fillRect(0, 0, w, h);

    // 文字用亮红色
    ctx.fillStyle = '#ff6b6b';

    // 等宽字体，方便看堆栈里的路径
    ctx.font = '13px monospace';

    // 文字左对齐
    ctx.textAlign = 'left';

    // 把错误文本按换行拆成多行
    var lines = String(msg).split('\n');

    // 最多显示 26 行，防止超出屏幕
    for (var i = 0; i < lines.length && i < 26; i++) {
      // 每行截断到 42 个字符，防止一行太长看不见后面
      ctx.fillText(lines[i].slice(0, 42), 12, 30 + i * 20);
    }
  } catch (e) {
    // 连错误界面都画不出来时，只能往控制台打一行，没有别的办法了
    console.error('[game] 连错误都画不出来：' + (e && e.message));
  }
}
