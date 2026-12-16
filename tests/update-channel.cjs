const assert=require('node:assert/strict');
const {selectRelease,feedFor,installedChannel,validChannel,channelAllowsDowngrade,expectedFeedVersion,canInstallStaged}=require('../desktop/update-channel.cjs');
const mk=(tag_name,prerelease,assets=true,draft=false)=>({tag_name,prerelease,draft,assets:assets?[{name:'latest.yml'},{name:'Ad_Overlay_Studio_Setup_'+tag_name.slice(1)+'.exe'}]:[]});
assert.equal(installedChannel('1.1.0-nightly.44'),'nightly');assert(validChannel('nightly'));assert(!validChannel('main'));assert(channelAllowsDowngrade('1.1.0-nightly.44','release'));assert(!channelAllowsDowngrade('1.1.0','release'));assert(!channelAllowsDowngrade('1.1.0','nightly'));
const releases=[mk('v1.0',false,false),mk('v1.1.0-ptr.2',true),mk('v1.1.0-ptr.10',true),mk('v1.1.0-ptr.20',true,true,true),mk('v1.1.0',false)];
assert.equal(selectRelease(releases,'release').tag_name,'v1.1.0');
assert.equal(selectRelease(releases,'ptr').tag_name,'v1.1.0-ptr.10');
assert.equal(selectRelease([releases[0]],'release'),null);assert.equal(selectRelease(releases,'nightly'),null);assert.equal(selectRelease([{...mk('v1.2.0',false),assets:[{name:'latest.yml'},{name:'Ad_Overlay_Studio_Setup_1.1.0.exe'}]}],'release'),null);
feedFor('ptr',async(url,options)=>{assert.match(url,/\/releases\?per_page=100$/);assert.equal(options.headers['Cache-Control'],'no-cache');return {ok:true,json:async()=>releases}}).then(f=>{assert.match(f.url,/v1\.1\.0-ptr\.10\/$/);assert.equal(expectedFeedVersion(f),'1.1.0-ptr.10');console.log('Update channels isolated; newest complete PTR selected.')}).catch(e=>{console.error(e);process.exitCode=1});

const staged={channel:'release',verified:true,stagedVersion:'1.2.0',expectedReleaseVersion:'1.2.0'};
assert(canInstallStaged(staged));assert(!canInstallStaged({...staged,verified:false}));assert(!canInstallStaged({...staged,expectedReleaseVersion:'1.2.1'}));assert(!canInstallStaged({...staged,channel:'ptr'}));
const n={channel:'nightly',verified:true,stagedVersion:'nightly.48',nightlyDownload:{run:{id:100,number:48}},nightlyCandidate:{id:100,number:48}};
assert(canInstallStaged(n));assert(!canInstallStaged({...n,verified:false}));assert(!canInstallStaged({...n,nightlyCandidate:null}));assert(!canInstallStaged({...n,nightlyCandidate:{id:101,number:49}}));assert(!canInstallStaged({...n,channel:'release'}));
