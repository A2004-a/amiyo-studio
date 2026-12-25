#!/usr/bin/env node
'use strict';
// npm run update: the same as "amiyo update".
process.argv.splice(2, 0, 'update');
require('../terminal/cli.js');
