#!/usr/bin/env node
'use strict';

/* ==================== 功能 ====================
 * 契约检查入口 —— 只有三行，真正的检查在 script/check/ 下。
 * ==============================================*/

const path = require('path');
const problems = require('./check/index.js').run(path.resolve(__dirname, '..'));

process.exit(problems ? 1 : 0);
