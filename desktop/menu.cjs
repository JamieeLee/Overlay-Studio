'use strict';
// Native menu entries send only named, predefined commands to the editor.
const {commands}=require('../js/editor-commands.js');
function buildStudioMenu(send,close){
 const command=(label,id,accelerator)=>({label,...(accelerator?{accelerator}:{}),click:()=>send(id)});
 return [
  {label:'File',submenu:[command('Open design…','import','CmdOrCtrl+O'),command('Import media…','media','CmdOrCtrl+I'),command('Save','save','CmdOrCtrl+S'),command('Save As…','save-as','CmdOrCtrl+Shift+S'),command('Export…','export','CmdOrCtrl+E'),command('Discard edits','discard'),command('Open linked marquee…','linked-open'),{type:'separator'},{label:'Exit Studio',accelerator:'Alt+F4',click:close}]},
  {label:'Edit',submenu:[command('Undo','undo','CmdOrCtrl+Z'),command('Redo','redo','CmdOrCtrl+Shift+Z'),{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'},{type:'separator'},...commands.filter(c=>!['cut','copy','paste','selectAll'].includes(c.id)).map(c=>({...command(c.label,'layer-'+c.id,c.shortcut),registerAccelerator:false}))]},
  {label:'View',submenu:[command('Design Studio','overlays'),command('Alerts & Ads','notifications'),command('Properties','properties'),command('Materials','materials'),command('Effects','effects'),command('Show / hide inspector','toggle-dock'),{type:'separator'},command('Fit canvas','canvas-fit','CmdOrCtrl+0'),command('Actual size','canvas-actual','CmdOrCtrl+1'),command('Show all layers','canvas-all'),command('Zoom to selection','canvas-selection'),command('Zoom in','canvas-in'),command('Zoom out','canvas-out'),{type:'separator'},{role:'togglefullscreen'}]},
  {label:'Help',submenu:[command('What’s new','notes'),command('Check for updates','updates'),command('Online guide','guide')]}
 ];
}
module.exports={buildStudioMenu};
