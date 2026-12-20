// Command identities, labels and shortcuts shared by Electron and the canvas.
// Native text controls retain their own clipboard and editing shortcuts.
const StudioCommands=(()=>{
 const commands=[
  ["rename","Rename layer","F2"],["duplicate","Duplicate layer","CmdOrCtrl+D","suiteDuplicate"],
  ["group","Group","CmdOrCtrl+G","layersGroup"],["ungroup","Ungroup","CmdOrCtrl+Shift+G","layersUngroup"],
  ["copy","Copy","CmdOrCtrl+C","layersCopy"],["cut","Cut","CmdOrCtrl+X","layersCut"],
  ["paste","Paste","CmdOrCtrl+V","layersPaste"],["selectAll","Select all","CmdOrCtrl+A","layersAll"],
  ["delete","Delete layer","Delete","suiteDelete"],["raise","Raise layer","]","suiteUp"],
  ["lower","Lower layer","[","suiteDown"],["front","Bring to front","Shift+]","layersFront"],
  ["back","Send to back","Shift+[","layersBack"]
 ].map(([id,label,shortcut,button])=>({id,label,shortcut,button}));
 const byKey=new Map(commands.map(item=>[item.shortcut.toLowerCase(),item]));
 function match(event){
  if(event.altKey||event.isComposing||event.defaultPrevented)return;
  const key=({BracketLeft:"[",BracketRight:"]",Backspace:"delete"})[event.code]||event.key.toLowerCase();
  return byKey.get((event.ctrlKey||event.metaKey?"cmdorctrl+":"")+(event.shiftKey?"shift+":"")+(key==="backspace"?"delete":key));
 }
 return {commands,match};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=StudioCommands;
