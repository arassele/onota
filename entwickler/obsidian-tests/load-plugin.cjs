const Module=require('module'),assert=require('assert/strict');const original=Module._load;
class Plugin{}class PluginSettingTab{}class Modal{}
Module._load=function(name,...rest){return name==='obsidian'?{Plugin,PluginSettingTab,Modal}:original.call(this,name,...rest)};
const PluginClass=require('../../obsidian-plugin/chang-sync/main.js');assert.equal(typeof PluginClass,'function');assert.ok(PluginClass.prototype instanceof Plugin);console.log('PASS bundled plugin loads using only Obsidian host imports');
