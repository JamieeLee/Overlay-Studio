'use strict';
// Native menu entries send only named, predefined commands to the editor.
function buildStudioMenu(send,close){
 const command=(label,id,accelerator)=>({label,...(accelerator?{accelerator}:{}),click:()=>send(id)});
 return [
  {label:'File',submenu:[command('Import overlay…','import','CmdOrCtrl+O'),command('Save changes','save','CmdOrCtrl+S'),command('Discard edits','discard'),{type:'separator'},{label:'Exit Studio',accelerator:'Alt+F4',click:close}]},
  {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
  {label:'View',submenu:[command('Overlay editor','overlays'),command('Ad design workspace','design'),command('Properties','properties'),command('Materials','materials'),command('Show / hide inspector','toggle-dock'),{type:'separator'},command('Fit canvas','canvas-fit','CmdOrCtrl+0'),command('Actual size','canvas-actual','CmdOrCtrl+1'),command('Zoom in','canvas-in'),command('Zoom out','canvas-out'),{type:'separator'},{role:'togglefullscreen'}]},
  {label:'OBS',submenu:[command('Connection settings','connect'),command('Add to OBS','source'),{type:'separator'},command('Test full pass','test'),command('Stop test','stop')]},
  {label:'Settings',submenu:[command('Preferences…','preferences','CmdOrCtrl+,')]},
  {label:'Help',submenu:[command('What’s new','notes'),command('Check for updates','updates'),command('Online guide','guide')]}
 ];
}
module.exports={buildStudioMenu};
