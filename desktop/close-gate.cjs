'use strict';
// Native X / Alt+F4 use the same renderer dialog as Finish editing.
function installCloseGate(win,isInstalling){
 let approved=false;
 win.confirmStudioExit=()=>{approved=true;try{win.close()}finally{approved=false}};
 win.on('close',event=>{
  if(approved||isInstalling())return;
  event.preventDefault();
  if(!win.webContents.isDestroyed())win.webContents.send('studio:close-requested');
 });
}
module.exports={installCloseGate};
