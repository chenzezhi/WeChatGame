'use strict';

/* ==================== 备份 ====================
 * 这是 public/boot/6/scene.js 的旧版本（原样复制）。
 * 新版本已经写进 public/boot/6/scene.js，同一位置同名替换。
 * 想回旧版本：把这份内容覆盖回去即可。
 * ==============================================*/

var watch = require('../readyWatch.js');

watch.onReady('files', function () {
  try {
    require('./1/readData.js');
    require('./2/createAssets.js');

    watch.onReady('assets', function () {
      try {
        require('./3/createObjects.js');
        require('./4/bindWire.js');
        require('./5/bindTouch.js');
        require('./6/play.js');
        require('./7/wave.js');
        require('./8/menu.js');
        require('./9/scenery.js');
        require('./10/hud.js');
        require('./11/chest.js');
        require('./12/overlay.js');
        require('./13/sound.js');
        require('./14/bgm.js');

        watch.mark('scene');
      } catch (e) {
        require('../drawError.js').show(e);
      }
    });
  } catch (e) {
    require('../drawError.js').show(e);
  }
});
