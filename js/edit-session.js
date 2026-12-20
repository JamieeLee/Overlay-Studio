// One input gesture owns one draft. The document, target and history identity
// must still match when the browser finally delivers change or cancel.
function createStudioDrafts(model,context,commit,rollback){
 let draft=null;
 const same=(a,b)=>a.doc===b.doc&&a.target===b.target&&a.part===b.part&&a.history===b.history&&a.revision===b.revision;
 function finish(field,cancel=false){
  if(!draft||draft.field!==field)return false;
  const previous=draft;draft=null;
  const now=context();
  if(!same(previous.context,now)||model.sameSnapshot(previous.before,model.snapshot(now.doc)))return false;
  if(cancel)rollback(model.restore(previous.before));
  else commit(previous.before);
  return true;
 }
 function begin(field){
  if(draft&&draft.field!==field)finish(draft.field);
  const now=context();
  if(draft&&!same(now,draft.context))draft=null;
  if(!draft)draft={field,context:now,before:model.snapshot(now.doc)};
 }
 return {begin,finish,flush:()=>draft?finish(draft.field):false};
}
if(typeof module!=="undefined"&&module.exports)module.exports=createStudioDrafts;
