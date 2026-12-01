'use strict';

/* ==================== 功能 ====================
 * 类型名单 —— 唯一知道"有哪些类型"的地方。
 *
 * 分发器不认识类型，所以名单只能在这里登记。
 * 加一个类型：写一个 kinds/<类型>.js，再来这里加一行。
 * ==============================================*/

var dispatch = require('../../../../support/dispatch.js');

dispatch.register('shop', require('./shop.js'));
dispatch.register('slot', require('./slot.js'));
dispatch.register('box', require('./box.js'));
dispatch.register('text', require('./text.js'));
