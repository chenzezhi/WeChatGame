'use strict';

/* ==================== 说明 ====================
 * 这是「assets 资源分包」的入口文件。
 *
 * 微信小游戏规定：game.json 里 subpackages 声明的每个 root 目录下，
 * 必须存在一个 game.js（文件名固定），否则构建会报：
 *   could not find the corresponding file: "xxx/game.js"
 *
 * wx.loadSubpackage 下载完这个分包后，会自动执行这个文件。
 * 我们只把资源（图片 / 音频 / txt）放在这个目录里，没有代码要跑，
 * 所以这里留空即可，不要写任何逻辑。
 * ==============================================*/
