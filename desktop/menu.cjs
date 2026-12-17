'use strict';
// Native menu entries send only named, predefined commands to the editor.
function buildStudioMenu(send,close){
 const command=(label,id,accelerator)=>({label,...(accelerator?{accelerator}:{}),click:()=>send(id)});
 return [
  {label:'File',submenu:[command('Open design…','import','CmdOrCtrl+O'),command('Save','save','CmdOrCtrl+S'),command('Discard edits','discard'),{type:'separator'},{label:'Exit Studio',accelerator:'Alt+F4',click:close}]},
  {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
  {label:'View',submenu:[command('Design Studio','overlays'),command('Alerts & Ads','notifications'),command('Ad Designer','design'),command('Properties','properties'),command('Materials','materials'),command('Effects','effects'),command('Show / hide inspector','toggle-dock'),{type:'separator'},command('Fit canvas','canvas-fit','CmdOrCtrl+0'),command('Actual size','canvas-actual','CmdOrCtrl+1'),command('Zoom in','canvas-in'),command('Zoom out','canvas-out'),{type:'separator'},{role:'togglefullscreen'}]},
  {label:'Help',submenu:[command('What’s new','notes'),command('Check for updates','updates'),command('Online guide','guide')]}
 ];
}
module.exports={buildStudioMenu};
