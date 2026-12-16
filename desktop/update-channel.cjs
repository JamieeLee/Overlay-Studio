'use strict';
const BASE='https://api.github.com/repos/JamieeLee/Twitch-Ad-Overlay';
const DOWNLOAD='https://github.com/JamieeLee/Twitch-Ad-Overlay/releases/download/';
const parse=tag=>{const m=/^v(\d+)\.(\d+)(?:\.(\d+))?(?:-ptr\.(\d+))?$/.exec(tag);return m?{parts:[+m[1],+m[2],+(m[3]||0),m[4]?+m[4]:Infinity],ptr:!!m[4]}:null};
function compareVersions(a,b){
 const x=parse('v'+a)?.parts,y=parse('v'+b)?.parts;if(!x||!y)return 0;
 for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;
 return 0;
}
function selectRelease(releases,channel){
 if(!['release','ptr'].includes(channel))return null;
 const candidates=releases.filter(r=>{const v=parse(r.tag_name);return !r.draft&&v&&r.prerelease===(channel==='ptr')&&v.ptr===(channel==='ptr')&&Array.isArray(r.assets)&&r.assets.some(a=>a.name==='latest.yml')&&r.assets.some(a=>a.name==='Ad_Overlay_Studio_Setup_'+r.tag_name.slice(1)+'.exe')});
 candidates.sort((a,b)=>{const x=parse(a.tag_name).parts,y=parse(b.tag_name).parts;for(let i=0;i<4;i++){if(x[i]!==y[i])return x[i]>y[i]?-1:1}return 0});
 return candidates[0]||null
}
async function feedFor(channel,request=fetch){
 const response=await request(BASE+'/releases?per_page=100',{headers:{Accept:'application/vnd.github+json','User-Agent':'Ad-Overlay-Studio','Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('GitHub release check failed');
 const releases=await response.json();if(!Array.isArray(releases))throw Error('Unexpected GitHub response');
 const r=selectRelease(releases,channel);
 return r?{provider:'generic',url:DOWNLOAD+encodeURIComponent(r.tag_name)+'/',channel:'latest'}:null
}
const channels=['release','ptr','nightly'];
function installedChannel(version){return /-nightly\.\d+$/.test(version)?'nightly':/-ptr\.\d+$/.test(version)?'ptr':'release'}
function validChannel(value){return channels.includes(value)}
function expectedFeedVersion(feed){const tag=decodeURIComponent(new URL(feed.url).pathname.split('/').filter(Boolean).at(-1));return parse(tag)?tag.slice(1):null}
function channelAllowsDowngrade(version,channel){return validChannel(channel)&&installedChannel(version)!==channel&&channel!=='nightly'}
// A staged installer must match the channel and the latest successful check.
function canInstallStaged({channel,verified,stagedVersion,expectedReleaseVersion,nightlyDownload,nightlyCandidate}){
 if(!verified||!validChannel(channel)||!stagedVersion)return false;
 if(channel==='nightly')return !!nightlyDownload&&!!nightlyCandidate&&nightlyDownload.run.id===nightlyCandidate.id&&nightlyDownload.run.number===nightlyCandidate.number&&stagedVersion==='nightly.'+nightlyCandidate.number;
 return stagedVersion===expectedReleaseVersion&&installedChannel(stagedVersion)===channel;
}
module.exports={selectRelease,feedFor,compareVersions,installedChannel,validChannel,channelAllowsDowngrade,expectedFeedVersion,canInstallStaged};
