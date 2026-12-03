import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getProtoRuntime } from '../shared/proto-runtime.mjs';
import { ensureUnpackedAssets } from '../scripts/wxapkg-unpacker.mjs';
import { acceptWebSocket } from './ws-rfc6455.mjs';
import { referenceDir, referenceReady } from '../scripts/prepare-reference.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const rt = getProtoRuntime();
const unpackDir = ensureUnpackedAssets().unpackDir;
const bundle = rt.buildBrowserProtoBundle();
const tokens = new Map();
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.json':'application/json; charset=utf-8', '.wasm':'application/wasm', '.atlas':'text/plain; charset=utf-8', '.mp3':'audio/mpeg', '.m4a':'audio/mp4', '.ttf':'font/ttf' };
const json = (res, status, data) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
async function body(req) { let chunks=[], n=0; for await (let chunk of req) { n+=chunk.length; if(n>65536) throw Error('body too large'); chunks.push(chunk); } return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://local');
    if (url.pathname === '/user/login' && req.method === 'POST') {
      const input = await body(req);
      if (typeof input.code !== 'string' || !input.code.trim()) return json(res,400,{err_code:1,message:'本地测试需要 code'});
      const id = crypto.createHash('sha256').update(input.code).digest('hex').slice(0,16);
      const token = crypto.randomBytes(24).toString('hex'); tokens.set(token, id);
      return json(res,200,{err_code:0,data:{user:{uid:id,openId:input.code},token,expireMs:Date.now()+86400000}});
    }
    // v223 local bridge: the original client asks /api/client/login after the
    // SDK login response. Keep the same response shape, but issue an explicitly
    // local demo token instead of contacting the production account service.
    if (url.pathname === '/api/client/login' && req.method === 'POST') {
      const input = await body(req);
      if (!input || typeof input !== 'object') return json(res,400,{err_code:1,message:'invalid login body'});
      const uid = '100001';
      const token = 'mock_game_token_100001';
      tokens.set(token, uid);
      return json(res,200,{err_code:0,errmsg:'',data:{user:{uid,openId:'mock_openid_100001',nickName:'本地验收账号',avatar:''},token,expireMs:Date.now()+86400000}});
    }
    if (url.pathname === '/play') {res.writeHead(302,{Location:'/play/'});return res.end();}
    if (url.pathname.startsWith('/play/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res,405,{error:'method not allowed'});
      if (!referenceReady()) return json(res,503,{error:'请先运行 npm run prepare-reference'});
      const rel=decodeURIComponent(url.pathname.slice('/play/'.length)||'index.html');
      const shell=path.join(publicDir,'play'); let file=path.resolve(shell,rel);
      if(!file.startsWith(shell+path.sep)) return json(res,403,{error:'forbidden'});
      if(!fs.existsSync(file)||!fs.statSync(file).isFile()) {
        const base=path.join(referenceDir,'web'); file=path.resolve(base,rel);
        if(!file.startsWith(base+path.sep)) return json(res,403,{error:'forbidden'});
      }
      if(!fs.existsSync(file)||!fs.statSync(file).isFile()) return json(res,404,{error:'not found'});
      res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
      if(req.method==='HEAD') return res.end();fs.createReadStream(file).pipe(res);return;
    }
    if (url.pathname === '/native223' || url.pathname === '/native223-scene') {res.writeHead(302,{Location:url.pathname+'/'});return res.end();}
    const isSceneOnly = url.pathname.startsWith('/native223-scene/');
    if (url.pathname.startsWith('/native223/') || isSceneOnly) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res,405,{error:'method not allowed'});
      const prefix = isSceneOnly ? '/native223-scene/' : '/native223/';
      const rel = decodeURIComponent(url.pathname.slice(prefix.length) || 'index.html');
      // Scene-only mode explicitly removes the remote resources preload, just
      // to inspect the local original main.scene when that bundle is missing.
      if (isSceneOnly && rel === 'src/settings.5683d.json') {
        const settings = JSON.parse(fs.readFileSync(path.join(unpackDir,rel),'utf8'));
        settings.assets.preloadBundles = settings.assets.preloadBundles.filter(x => x.bundle !== 'resources');
        return json(res,200,settings);
      }
      const shellRoot = path.join(publicDir,'native223');
      let file = path.resolve(shellRoot,rel);
      if (!file.startsWith(shellRoot + path.sep)) return json(res,403,{error:'forbidden'});
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        file=path.resolve(unpackDir,rel);
        if (!file.startsWith(unpackDir + path.sep)) return json(res,403,{error:'forbidden'});
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res,404,{error:'not found'});
      res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
      if(req.method==='HEAD') return res.end(); fs.createReadStream(file).pipe(res); return;
    }
    if (url.pathname === '/reference') {res.writeHead(302,{Location:'/reference/'});return res.end();}
    if (url.pathname === '/reference-status') return json(res,200,{ready:referenceReady()});
    if (url.pathname.startsWith('/reference/') || url.pathname.startsWith('/mix-game/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res,405,{error:'method not allowed'});
      if (!referenceReady()) return json(res,503,{error:'参考版本尚未准备，请运行 npm run prepare-reference'});
      const isMirror = url.pathname.startsWith('/mix-game/');
      const base = path.join(referenceDir, isMirror ? 'cdn_mirror' : 'web');
      const rel = decodeURIComponent(isMirror ? url.pathname.slice(1) : url.pathname.slice('/reference/'.length) || 'index.html');
      let file = path.resolve(base,rel);
      if (!file.startsWith(base + path.sep)) return json(res,403,{error:'forbidden'});
      let fallback = false;
      if (isMirror && !fs.existsSync(file)) {
        const fallbackBase = path.join(referenceDir,'local_fallback');
        file = path.resolve(fallbackBase, rel);
        if (!file.startsWith(fallbackBase + path.sep)) return json(res,403,{error:'forbidden'});
        fallback = true;
        // These two files in the reference mirror are Resource Han Rounded CN
        // fallback fonts, not the original proprietary fonts. Their stored names
        // use compressed UUIDs; the engine asks for expanded UUID + font name.
        const fallbackFonts = {
          'mix-game/mr_wx_online/remote/resources/native/7b/7baeb8ba-716e-4668-a20c-6096d57d416e.efad6/FZ_PCL_Bold.ttf':'mix-game/mr_wx_online/remote/resources/native/7b/7brri6cW-5GaK-IMYJ-bVfU-Fu.efad6.ttf',
          'mix-game/mr_wx_online/remote/resources/native/46/46b6345f-777f-479d-8481-7d060f2fcefd.3ae93/JiangChengYuanTi700W.ttf':'mix-game/mr_wx_online/remote/resources/native/46/46tjRfd3-9HnY-SBfQ-YPL8-79.3ae93.ttf'
        };
        if(!fs.existsSync(file) && fallbackFonts[rel]) file=path.join(referenceDir,'cdn_mirror',fallbackFonts[rel]);
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res,404,{error:'not found'});
      // The reference mirror contains this animation's metadata but not its
      // binary curve chunk. Preserve the clip as an explicitly degraded, empty
      // animation rather than fabricate its keyframes. Prefer the original
      // unchanged whenever the correctly versioned binary is supplied.
      const missingAnimations = {
        'mix-game/mr_wx_online/remote/resources/import/ef/ef33b723-9a4c-4170-b144-3fd37cae6afc.75f66.json': {name:'NpcOrderOverPopAni',settingsIndex:21},
        'mix-game/mr_wx_online/remote/resources/import/db/dbd4413b-2919-4ea9-8da5-949084937302.584f0.json': {name:'wave_animation_clip',settingsIndex:49}
      };
      const missingAnimation=missingAnimations[rel];
      if (!fallback && missingAnimation && !fs.existsSync(file.slice(0,-5)+'.bin')) {
        const data=JSON.parse(fs.readFileSync(file,'utf8'));
        const clip=data.document?.[0], settings=data.document?.[missingAnimation.settingsIndex];
        if (clip?.__type__==='cc.AnimationClip' && clip._name===missingAnimation.name && settings?.__type__==='cc.AnimationClipAdditiveSettings' && data.chunks?.length===1 && data.chunks[0]==='.bin') {
          clip._tracks=[];
          clip._additiveSettings={__id__:1};
          data.document=[clip,settings];
          data.chunks=[];
          res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','X-Local-Animation-Fallback':'empty-missing-curves','Cache-Control':'no-store'});
          return res.end(req.method==='HEAD'?'':JSON.stringify(data));
        }
      }
      // Some mirrored image assets advertise ASTC+PNG but have only the PNG.
      // When the image asset's own metadata is available, select its verified
      // same-version PNG instead of serving PNG bytes as a fake ASTC file.
      const m = !fallback && rel.match(/^mix-game\/mr_wx_online\/remote\/resources\/import\/([a-f0-9]{2})\/([a-f0-9-]+)\.[a-f0-9]{5}\.json$/i);
      if (m && fs.statSync(file).size < 1024) {
        const data=JSON.parse(fs.readFileSync(file,'utf8'));
        const image=Array.isArray(data) && Array.isArray(data[3]) && data[3].length === 1 && data[3][0] === 'cc.ImageAsset' && data[5]?.[0];
        if (image && typeof image.fmt==='string' && image.fmt.includes('_0') && image.fmt.startsWith('7@')) {
          const dir=path.join(referenceDir,'cdn_mirror','mix-game','mr_wx_online','remote','resources','native',m[1]);
          const files=fs.existsSync(dir)?fs.readdirSync(dir):[];
          const png=files.filter(x=>x.startsWith(m[2]+'.') && x.endsWith('.png'));
          if (png.length===1 && !files.includes(png[0].slice(0,-4)+'.astc')) {
            image.fmt='0';
            res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','X-Local-Image-Fallback':'png'});
            return res.end(req.method==='HEAD'?'':JSON.stringify(data));
          }
        }
      }
      let contentType = mime[path.extname(file)] || 'application/octet-stream';
      if (contentType === 'application/octet-stream' && !path.extname(file)) {
        const fd = fs.openSync(file,'r'); const signature = Buffer.alloc(8);
        try { fs.readSync(fd,signature,0,8,0); } finally { fs.closeSync(fd); }
        if (signature.equals(Buffer.from([137,80,78,71,13,10,26,10]))) contentType='image/png';
      }
      const headers = {'Content-Type':contentType};
      if(fallback) headers['X-Local-Fallback'] = '1';
      res.writeHead(200,headers);
      if(req.method==='HEAD') return res.end();
      fs.createReadStream(file).pipe(res); return;
    }
    if (url.pathname.startsWith('/__cdn__/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res,405,{error:'method not allowed'});
      const rel = decodeURIComponent(url.pathname.slice('/__cdn__/'.length));
      const cacheRoot = path.join(root, '.cache', 'cdn223');
      const cacheFile = path.resolve(cacheRoot, rel);
      if (!cacheFile.startsWith(cacheRoot + path.sep)) return json(res,403,{error:'forbidden'});
      // Exact versioned file paths may be reused from the reference mirror.
      // Never alias the old resources config to the 223 config.
      const referenceRoot = path.join(referenceDir,'cdn_mirror','mix-game','mr_wx_online');
      const referenceFile = path.resolve(referenceRoot, rel);
      if (!referenceFile.startsWith(referenceRoot + path.sep)) return json(res,403,{error:'forbidden'});
      const versioned = /^remote\/(?:resources|label-plus)\//.test(rel) && /\.[a-f0-9]{5}\.[a-z0-9]+$/i.test(rel);
      const shared = referenceReady() && versioned && fs.existsSync(referenceFile) && fs.statSync(referenceFile).isFile();
      const local = fs.existsSync(cacheFile) && fs.statSync(cacheFile).isFile() ? cacheFile : (shared ? referenceFile : null);
      if (local && !url.search) {
        const headers = {'Content-Type':mime[path.extname(local)] || 'application/octet-stream', 'X-Asset-Source':local === cacheFile ? '223-cache' : 'reference-exact-path'};
        if (rel.startsWith('remote/label-plus/')) headers['X-Local-Bundle-Version']='b5d00';
        res.writeHead(200,headers);
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(local).pipe(res); return;
      }
      // Fixed upstream; this is not an arbitrary URL proxy. Successful GETs are
      // atomically cached so a later session can use the same versioned files.
      const upstream = 'https://incubator-static.easygame2021.com/mix-game/mr_wx_online/' + url.pathname.slice('/__cdn__/'.length) + url.search;
      const request = https.request(upstream,{method:req.method, timeout:8000},r=>{
        res.writeHead(r.statusCode || 502, {'content-type':r.headers['content-type'] || 'application/octet-stream'});
        if (req.method === 'GET' && r.statusCode === 200 && !url.search) {
          fs.mkdirSync(path.dirname(cacheFile), {recursive:true});
          const temp = cacheFile + '.' + crypto.randomBytes(6).toString('hex') + '.part';
          const output = fs.createWriteStream(temp);
          output.on('error',()=>fs.rm(temp,{force:true},()=>{}));
          output.on('finish',()=>{if (r.complete) fs.rename(temp,cacheFile,()=>{}); else fs.rm(temp,{force:true},()=>{});});
          r.on('error',()=>output.destroy());
          r.pipe(output);
        }
        r.pipe(res);
      });
      request.on('timeout',()=>request.destroy(new Error('CDN timeout')));
      request.on('error',()=>{if(!res.headersSent) json(res,502,{error:'CDN 不可访问，远程资源未获取'}); else res.destroy();});
      request.end(); return;
    }
    if(url.pathname === '/js/proto-client-bundle.js') { res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'}); return res.end(bundle); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res,404,{error:'未实现的接口'});
    const rel = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = path.resolve(publicDir, '.' + rel);
    if (!file.startsWith(publicDir + path.sep)) return json(res,403,{error:'forbidden'});
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res,404,{error:'not found'});
    res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
    if(req.method==='HEAD') return res.end(); fs.createReadStream(file).pipe(res);
  } catch(e) { if (!res.headersSent) json(res,400,{error:e.message}); else res.destroy(); }
});
server.on('upgrade', (req,socket,head) => {
  const url = new URL(req.url,'http://local');
  const localDemo = url.pathname === '/local-demo/mushroom/ws/player' && url.searchParams.get('token') === 'mock_game_token_100001';
  // The v223 local bridge uses the strict path, 223 protocol runtime, and the
  // same explicitly-scoped demo fixtures as /play/. This is not production
  // data; it only lets the real 223 client exercise local server logic.
  const demoLogic = localDemo || url.pathname === '/mushroom/ws/player';
  const activeRt = localDemo ? getProtoRuntime('reference') : rt;
  const uid = localDemo ? '100001' : tokens.get(url.searchParams.get('token'));
  if((url.pathname !== '/mushroom/ws/player' && !localDemo) || !uid) {socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); return;}
  let seq = 0; let conn;
  // Narrow, connection-scoped test fixture for the first old-version farm tile.
  // Values come from cfg_gdtask/cfg_gdextend; this is not a recovered save or
  // a general implementation of the game's authoritative rules.
  // The old client temporarily hides 100 prosperity before the mushroom-room
  // milestone. A 100-point starting offset is an explicit demo assumption so
  // its level-2 farm's configured 100-point upgrade threshold can be met;
  // the original initial save and source of these points are not recovered.
  const demo = { coin:500, prosperity:100, tile:null, tileUnlockAtMs:0, nextCollectMs:0, building:null, guideStages:[], npcTasks:[{taskId:2001,functionType:2,taskType:9,action:[1],demand:800,rewardId:2002001,desc:'',curProgress:500},{taskId:2002,functionType:2,taskType:9,action:[1],demand:1500,rewardId:2002002,desc:'',curProgress:500},{taskId:2003,functionType:2,taskType:9,action:[1],demand:3000,rewardId:2002003,desc:'',curProgress:500}], items:{}, gachaDrawCount:0, task:{taskId:10011,functionType:1,taskType:1,action:[1],demand:1,rewardId:1010011,desc:'收获1次金币',curProgress:0} };
  const demoMushroom = {MushroomId:'local-test-mushroom-1',MushroomConfigId:10010,Name:'滑子菇菇',UsageStatus:1,MushroomLevel:1,GrowthValue:2,Score:100};
  const demoMushrooms = [demoMushroom];
  let demoGachaLevel=1;
  let secondFarmTile=null, secondFarmUnlockAtMs=0, secondFarmBuilding=null, secondFarmNextCollectMs=0;
  let portTile=null, portUnlockAtMs=0, beachTile=null, beachUnlockAtMs=0;
  // Fixed single-ship test order; the old table supplies the cost and item
  // reward, but which orders the real server generates has not been recovered.
  const makeFirstShip = () => ({shipId:1,state:1,cargoHold:[1,2,3,4].map(cargoHoldId=>({cargoHoldId,orderId:1101201,isCompleted:false})),departTime:0,returnTime:0,shipTicketConsume:0,unitTime:0,todaySentCount:0});
  let demoShip=makeFirstShip();
  const demoFunctions = () => [18,...(portTile?.Status===1?[13]:[]),...(beachTile?.Status===1?[14]:[])];
  // GDCommon.InitAward specifies lane 3 / award 1. Other lanes and the
  // owner data below are a minimal local initialization fixture.
  const beachOwner={uid,liteId:uid,name:'本地测试',userLevel:1,beachLevel:1};
  const emptyBeachTeam=()=>({mushroomInfo:[],useItems:[],cheerPlayer:[],assistPlayer:[],power:0});
  const beachLanes=Array.from({length:6},(_,laneIndexId)=>({ownerPlayerBaseData:beachOwner,serialId:`local-beach-${laneIndexId}`,laneIndexId,laneConfigId:laneIndexId===3?1:0,goalPoint:1000,currPoint:0,attacker:emptyBeachTeam(),defender:emptyBeachTeam()}));
  // The 2006 helper task exists in the old tables; exposing it on startup is
  // a fixture choice because the original task delivery timing is unknown.
  let beachNewbieTask={taskId:2006,functionType:2,taskType:26,action:[2010],demand:1,rewardId:2002004,desc:'',curProgress:0};
  // A positive expired timestamp is required by the old client's free-refresh
  // UI; zero is treated as missing rather than "ready".
  let beachLevel=1, beachDeployed=[], beachCarryTimer=null, beachRewardPending=null, beachCarryCount=0, beachFreeRefreshTime=Math.floor(Date.now()/1000)-1, beachItemRefreshCount=0;
  const isBeachCarrying=id=>!!beachCarryTimer && beachLanes[3].defender.mushroomInfo.some(m=>m.MushroomId===id);
  // The fixed location and operation ID are from the old map/config. The UID
  // and initial presence are local fixtures, not an authoritative player save.
  let rockSerial=1, rockClearCount=0;
  const makeDemoRock = () => ({MapItemUid:`local-test-rock-${rockSerial}`,MapItemId:11101,mapId:11101,Status:0,StartClearTime:0,RefreshTime:0,MushroomId:''});
  let demoRock=makeDemoRock();
  // GDExtend marks 1000 as the initial mainland; it gates NPC placement.
  const demoTiles = () => [{TileId:1000,Status:1}, ...(demo.tile ? [demo.tile] : []), ...(secondFarmTile ? [secondFarmTile] : []), ...(portTile ? [portTile] : []), ...(beachTile ? [beachTile] : [])];
  // NPC tasks are exposed from startup as an explicit demo choice: the
  // old client initializes its NPC roster from the full task-list response.
  const demoTasks = () => [demo.task,...demo.npcTasks,...(beachNewbieTask?[beachNewbieTask]:[])];
  const updateNpcProgress = () => {for(const task of demo.npcTasks) task.curProgress=demo.coin;};
  const demoBuildings = () => [...(demo.building?[demo.building]:[]),...(secondFarmBuilding?[secondFarmBuilding]:[])];

  const reply = (name,data={}, special=false) => {
    const Cls = activeRt.Server2Client[name] || activeRt.common[name];
    conn.send(2, activeRt.packS2CFrame(Cls,data,special ? 0 : seq++));
  };
  conn = acceptWebSocket(req,socket,Buffer.alloc(0),(buf,send,close)=>{
    try {
      const msg = activeRt.unpackC2SFrame(buf);
      if(demoLogic) console.log('[local-demo request]',msg.opCode,msg.name,JSON.stringify(msg.data));
      if(!msg.crcValid) return close(1002);
      switch(msg.opCode) {
        case 1001: return reply('HeartBeatAckInfo',{serverTime:Date.now()},true);
        case 10001: return reply('LS2C_PlayerInfo',{name:'本地测试',liteId:uid,gameData:{userLevel:1,coin:demoLogic?demo.coin:0},populationLimitInfo:demoLogic?{populationCap:3,mushroomCountCap:200}:{}});
        case 10002: return reply('LS2C_PlayerReadyAckInfo',{ackCode:1,serverTimeMs:Date.now()});
        case 12005: return reply('LS2C_UserBaseInfo_Ack',{ackCode:1,userInfo:{guideStageList:demo.guideStages,functionIdList:demoFunctions()}});
        case 12066: return reply('LS2C_GetGroupQrcodeAuth_Ack',{ackCode:0});
        case 12121: return reply('LS2C_GetGameplayList_Ack',{ackCode:1,gameplays:[]});
        case 12221: return reply('LS2C_GetBeachGrowthFundInfo_Ack',{ackCode:1,beachGrowthFundInfoList:[]});
        case 11079: return reply('LS2C_GetVisitLogNew_Ack',{ackCode:1,visitLogList:[]});
        case 12247: if(demoLogic) return reply('LS2C_GetRedPointInfo_Ack',{ackCode:1,redPointBits:[]}); break;
        case 11071: if(demoLogic) return reply('LS2C_GetMapItemInfo_Ack',{ackCode:1,items:demoRock?[demoRock]:[]}); break;
        case 11072: if(demoLogic) {
          if(!demoRock || msg.data.mapItemUid!==demoRock.MapItemUid) return reply('LS2C_ClearMapItem_Start_Ack',{ackCode:2});
          if(demoRock.Status!==0) return reply('LS2C_ClearMapItem_Start_Ack',{ackCode:5});
          const mushroom=demoMushrooms.find(m=>m.MushroomId===msg.data.mushroomId);
          if(!mushroom || mushroom.UsageStatus!==1 || isBeachCarrying(mushroom.MushroomId)) return reply('LS2C_ClearMapItem_Start_Ack',{ackCode:3});
          mushroom.UsageStatus=2; // old client enum: clearState
          demoRock={...demoRock,Status:1,StartClearTime:Math.floor(Date.now()/1000),MushroomId:mushroom.MushroomId};
          reply('LS2C_ClearMapItem_Start_Ack',{ackCode:1,mapItem:demoRock,consumeList:[]});
          return reply('LS2C_NoticeSyncMushroomData',{mushroom});
        } break;
        case 11073: if(demoLogic) {
          if(!demoRock || msg.data.mapItemUid!==demoRock.MapItemUid) return reply('LS2C_ClearMapItem_Finish_Ack',{ackCode:2});
          if(demoRock.Status!==1 || Math.floor(Date.now()/1000)<demoRock.StartClearTime+2) return reply('LS2C_ClearMapItem_Finish_Ack',{ackCode:3});
          // The old config specifies two seconds, refreshTime 1 and exchange
          // 51001 (200 coins). Re-creating this fixed rock on refresh is a demo
          // rule; its server-side spawn behavior has not been recovered.
          const finished={...demoRock,Status:3,RefreshTime:Math.floor(Date.now()/1000)+1};
          const mushroom=demoMushrooms.find(m=>m.MushroomId===finished.MushroomId);
          demoRock=finished;
          rockClearCount++;
          if(mushroom) mushroom.UsageStatus=1;
          demo.coin+=200;
          updateNpcProgress();
          if([10031,10071].includes(demo.task.taskId)) demo.task.curProgress=1;
          reply('LS2C_ClearMapItem_Finish_Ack',{ackCode:1,mapItem:finished,obtainList:[{ItemId:1,ItemCount:200,ItemType:1}]});
          if(mushroom) reply('LS2C_NoticeSyncMushroomData',{mushroom});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
        } break;
        case 11099: if(demoLogic) {
          // The old client can poll at the exact refresh second, before it has
          // purged the cooldown entry. Delay this demo response until the next
          // second so its normal ACK handler can remove the stale instance.
          // Repeated polls still receive ACKs but only one creates a new rock.
          const uid=demoRock?.Status===3?demoRock.MapItemUid:null;
          const sendRefresh=()=>{
            let refreshed=[];
            if(uid && demoRock?.MapItemUid===uid && demoRock.Status===3 && Math.floor(Date.now()/1000)>demoRock.RefreshTime) {
              rockSerial++;
              demoRock=makeDemoRock();
              refreshed=[demoRock];
            }
            reply('LS2C_RefreshMapItemList_Ack',{code:1,mapItemList:refreshed});
          };
          const delay=uid?Math.max(0,(demoRock.RefreshTime+1)*1000+300-Date.now()):0;
          if(delay) {setTimeout(sendRefresh,delay).unref();return;}
          sendRefresh();return;
        } break;
        case 12031: if(demoLogic) return reply('LS2C_GetMushroomGachaInfo_Ack',{
          ackCode:1,houseLevel:demoGachaLevel,totalDrawCount:demo.gachaDrawCount,
          nextUpgradeConsumeItemList:[{ItemId:1,ItemCount:[0,500,1000,1500][demoGachaLevel]}],
          nextUpgradeRequiredUserProsperity:demoGachaLevel===3?700:100,nextUpgradeRequiredGachaCount:[0,2,5,8][demoGachaLevel],
          populationLimitInfo:{populationCap:demoGachaLevel===3?6:3,mushroomCountCap:200},
          gachaTypeConsumeInfoList:[{gachaType:2,consumeItemList:[{ItemId:4006,ItemCount:10,ItemType:107}]},{gachaType:3,consumeItemList:[{ItemId:4006,ItemCount:100,ItemType:107}]}],
        }); break;
        case 12032: if(demoLogic) {
          // The old table defines exchange 40 (10 dew) for one premium draw.
          // The actual random pool/service is unknown: use a fixed existing
          // config for this local acceptance fixture, not a claimed drop rate.
          if(msg.data.type!==2) return reply('LS2C_MushroomGachaDraw_Ack',{ackCode:5});
          if((demo.items[4006]||0)<10) return reply('LS2C_MushroomGachaDraw_Ack',{ackCode:3});
          demo.items[4006]-=10;
          demo.gachaDrawCount++;
          const hatched={MushroomId:`local-test-hatched-${demo.gachaDrawCount}`,MushroomConfigId:10010,Name:'滑子菇菇',UsageStatus:1,MushroomLevel:1,GrowthValue:2,Score:100};
          demoMushrooms.push(hatched);
          if([10101,10141,10191].includes(demo.task.taskId)) demo.task.curProgress=1;
          reply('LS2C_MushroomGachaDraw_Ack',{ackCode:1,mushroomInfoList:[hatched],currentDrawConsumeItemList:[{ItemId:4006,ItemCount:10,ItemType:107}],totalDrawCount:demo.gachaDrawCount,gachaTypeConsumeInfoList:[{gachaType:2,consumeItemList:[{ItemId:4006,ItemCount:10,ItemType:107}]},{gachaType:3,consumeItemList:[{ItemId:4006,ItemCount:100,ItemType:107}]}]});
          return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
        } break;
        case 12033: if(demoLogic) {
          // Reconstruct only levels 1→2 and 2→3. Requirements refer to the
          // current level's exchange and cumulative draw count in old tables.
          if(demoGachaLevel>=3) return reply('LS2C_MushroomGachaLevelUp_Ack',{ackCode:2});
          const cost=demoGachaLevel===1?500:1000, requiredDraws=demoGachaLevel===1?2:5;
          if(demo.gachaDrawCount<requiredDraws) return reply('LS2C_MushroomGachaLevelUp_Ack',{ackCode:6});
          if(demo.prosperity<100) return reply('LS2C_MushroomGachaLevelUp_Ack',{ackCode:5});
          if(demo.coin<cost) return reply('LS2C_MushroomGachaLevelUp_Ack',{ackCode:4});
          demo.coin-=cost;demoGachaLevel++;demo.prosperity+=90;updateNpcProgress();
          if((demo.task.taskId===10151 && demoGachaLevel===2) || (demo.task.taskId===10211 && demoGachaLevel===3)) demo.task.curProgress=demoGachaLevel;
          reply('LS2C_MushroomGachaLevelUp_Ack',{ackCode:1,houseLevel:demoGachaLevel,currentUpgradeConsumeItemList:[{ItemId:1,ItemCount:cost}],nextUpgradeConsumeItemList:[{ItemId:1,ItemCount:demoGachaLevel===2?1000:1500}],nextUpgradeRequiredUserProsperity:demoGachaLevel===2?100:700,nextUpgradeRequiredGachaCount:demoGachaLevel===2?5:8,populationLimitInfo:{populationCap:demoGachaLevel===2?3:6,mushroomCountCap:200},gachaTypeConsumeInfoList:[{gachaType:2,consumeItemList:[{ItemId:4006,ItemCount:10,ItemType:107}]},{gachaType:3,consumeItemList:[{ItemId:4006,ItemCount:100,ItemType:107}]}]});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
        } break;
        case 11042: if(demoLogic) return reply('LS2C_GetBeachVisitLog_Ack',{ackCode:1,visitLogList:[]}); break;
        case 11100: if(demoLogic) {
          if(beachTile?.Status!==1 || msg.data.fromUId!==uid || msg.data.toUId!==uid || !msg.data.isVisit) return reply('LS2C_GetOtherBeachInfo_Ack',{ackCode:2});
          return reply('LS2C_GetOtherBeachInfo_Ack',{ackCode:1,playerBaseInfo:beachOwner,isVisit:true,beachLevel,populationLevel:1,freeRefreshTime:beachFreeRefreshTime,itemRefreshCount:beachItemRefreshCount,tugLane:beachLanes,deployedMushroomIdList:beachDeployed,visitorList:[]});
        } break;
        case 11101: if(demoLogic) return reply('LS2C_TransportBeanInfo_Ack',{ackCode:beachTile?.Status===1?1:0,tugLane:beachCarryTimer?[beachLanes[3]]:[],assistTugLane:[],mineAssistTugLane:[]}); break;
        case 11109: if(demoLogic) {
          // No remote players are simulated. A valid empty list lets the
          // level-2 visit introduction open without inventing online users.
          return reply('LS2C_GetBeachRecommendedList_Ack',{ackCode:beachLevel>=2 && beachTile?.Status===1?1:2,playerBaseDataList:[],beachExtraInfoList:[],enemyPlayerBaseDataList:[],enemyBeachExtraInfoList:[]});
        } break;
        case 11131: if(demoLogic) {
          const ids=msg.data.mushroomIdList||[];
          if(beachTile?.Status!==1) return reply('LS2C_UpdateDeployedMushroomList_Ack',{ackCode:0});
          if(ids.some(id=>!demoMushrooms.some(m=>m.MushroomId===id))) return reply('LS2C_UpdateDeployedMushroomList_Ack',{ackCode:2});
          if(new Set(ids).size!==ids.length || ids.length>3) return reply('LS2C_UpdateDeployedMushroomList_Ack',{ackCode:3});
          if(beachCarryTimer || ids.some(id=>demoMushrooms.find(m=>m.MushroomId===id).UsageStatus!==1)) return reply('LS2C_UpdateDeployedMushroomList_Ack',{ackCode:4});
          if(ids.reduce((n,id)=>n+(demoMushrooms.find(m=>m.MushroomId===id).MushroomConfigId===20010?2:1),0)>3) return reply('LS2C_UpdateDeployedMushroomList_Ack',{ackCode:5});
          beachDeployed=[...ids];
          return reply('LS2C_UpdateDeployedMushroomList_Ack',{ackCode:1,deployedMushroomIdList:beachDeployed});
        } break;
        case 11102: if(demoLogic) {
          const ids=msg.data.mushroomIds||[];
          if(beachTile?.Status!==1 || msg.data.ownerId!==uid || msg.data.laneIndexId!==3 || ![1,2001,11001].includes(beachLanes[3].laneConfigId) || beachCarryTimer || beachRewardPending) return reply('LS2C_ChangeCamp_Ack',{ackCode:2});
          if(ids.length!==1 || msg.data.itemCount || msg.data.itemId) return reply('LS2C_ChangeCamp_Ack',{ackCode:3});
          if(!beachDeployed.includes(ids[0])) return reply('LS2C_ChangeCamp_Ack',{ackCode:11});
          const mushroom=demoMushrooms.find(m=>m.MushroomId===ids[0]);
          if(!mushroom || mushroom.UsageStatus!==1) return reply('LS2C_ChangeCamp_Ack',{ackCode:3});
          // Five seconds and a fixed 200-point pull are local demo choices;
          // real transport speed and conflict resolution are not reconstructed.
          const now=Math.floor(Date.now()/1000), awardId=beachLanes[3].laneConfigId;
          Object.assign(beachLanes[3],{optionTs:now,finishTs:now+5,defender:{...emptyBeachTeam(),playerBaseData:beachOwner,mushroomInfo:[mushroom],power:200,speedPermille:1000}});
          reply('LS2C_ChangeCamp_Ack',{ackCode:1,ownerId:uid,laneIndexId:3,consumeList:[]});
          reply('LS2C_SyncTugLane',{tugLane:[beachLanes[3]]});
          reply('LS2C_SyncTransportBeanInfo',{tugLane:[beachLanes[3]],assistTugLane:[],mineAssistTugLane:[]});
          beachCarryTimer=setTimeout(()=>{
            beachCarryTimer=null;
            if(socket.destroyed) return;
            beachCarryCount++;beachRewardPending=awardId;
            Object.assign(beachLanes[3],{laneConfigId:0,optionTs:0,finishTs:0,defender:emptyBeachTeam()});
            if([10121,10221].includes(demo.task.taskId)) demo.task.curProgress=1;
            reply('LS2C_SyncTugLane',{tugLane:[beachLanes[3]]});
            reply('LS2C_SyncTransportBeanInfo',{tugLane:[beachLanes[3]],assistTugLane:[],mineAssistTugLane:[]});
            reply('LS2C_SyncAwardAvailable',{awardId});
            reply('LS2C_SyncTaskState',{taskList:demoTasks()});
          },5000);
          beachCarryTimer.unref();
          return;
        } break;
        case 11103: if(demoLogic) {
          // Free interval and refresh-card costs come from cfg_gdwavelevel /
          // GDCommon. Contents and the per-connection count are demo choices.
          if(beachTile?.Status!==1 || beachCarryTimer || beachRewardPending || ![1,2].includes(msg.data.refreshType)) return reply('LS2C_SyncRefreshBeach_Ack',{ackCode:0});
          const consumeList=[];
          if(msg.data.refreshType===1) {
            if(Math.floor(Date.now()/1000)<beachFreeRefreshTime) return reply('LS2C_SyncRefreshBeach_Ack',{ackCode:2});
            beachFreeRefreshTime=Math.floor(Date.now()/1000)+28800;
          } else {
            const costs=[1,1,2,3,5,7,10,15,20],cost=costs[Math.min(beachItemRefreshCount,costs.length-1)];
            if((demo.items[4000]||0)<cost) return reply('LS2C_SyncRefreshBeach_Ack',{ackCode:3});
            demo.items[4000]-=cost;beachItemRefreshCount++;
            consumeList.push({ItemId:4000,ItemCount:cost,ItemType:108});
          }
          // Level 1 refresh yields shells; level 2 yields a level-1 supply
          // chest whose fixed local contents below are dew. Not real RNG.
          Object.assign(beachLanes[3],{serialId:`local-beach-3-refresh-${beachCarryCount}-${beachItemRefreshCount}`,laneConfigId:beachLevel>=2?11001:2001,optionTs:0,finishTs:0,defender:emptyBeachTeam()});
          return reply('LS2C_SyncRefreshBeach_Ack',{ackCode:1,ownerId:uid,tugLane:beachLanes,consumeList,freeRefreshTime:beachFreeRefreshTime,itemRefreshCount:beachItemRefreshCount,adRefreshCount:0});
        } break;
        case 11104: if(demoLogic) {
          if(beachTile?.Status!==1) return reply('LS2C_GetTugLaneAward_Ack',{ackCode:0});
          // The first two packages contain 3–6 units; supply chest item 7107
          // can give 3–5 dew. Fixed 3 / 3 / 5 are demo outcomes, not RNG.
          const itemId=beachRewardPending===1?4007:beachRewardPending===2001?4001:beachRewardPending===11001?4006:0;
          const itemCount=beachRewardPending===11001?5:3;
          const rewardList=itemId?[{rewardType:107,rewardList:[{itemId,itemCount,state:true}]}]:[];
          if(itemId) {demo.items[itemId]=(demo.items[itemId]||0)+itemCount;beachRewardPending=null;}
          return reply('LS2C_GetTugLaneAward_Ack',{ackCode:1,itemList:[],rewardInfo:{rewardList}});
        } break;
        case 12015: if(demoLogic) {
          if(msg.data.system!==2 || beachTile?.Status!==1) return reply('LS2C_Get_Upgrade_Cost_Ack',{ackCode:0,system:msg.data.system});
          // Supply current-level cost so the old beach panel initializes;
          // later upgrade execution remains intentionally unsupported.
          const coin=beachLevel===1?1000:1500;
          return reply('LS2C_Get_Upgrade_Cost_Ack',{ackCode:1,system:2,userProsperity:70,itemList:[{ItemId:4001,ItemCount:3,ItemType:107},{ItemId:1,ItemCount:coin}]});
        } break;
        case 11105: if(demoLogic) {
          if(beachTile?.Status!==1) return reply('LS2C_C2LS_UpgradeBeach_Ack',{ackCode:0});
          if(beachLevel!==1) return reply('LS2C_C2LS_UpgradeBeach_Ack',{ackCode:3});
          // Current-level exchange 3101: 1000 coins and three shells. Only
          // the first upgrade is reconstructed; level cap is a demo limit.
          if(demo.prosperity<70 || demo.coin<1000 || (demo.items[4001]||0)<3) return reply('LS2C_C2LS_UpgradeBeach_Ack',{ackCode:2});
          demo.coin-=1000;demo.items[4001]-=3;demo.prosperity+=200;updateNpcProgress();beachLevel=2;beachOwner.beachLevel=2;
          if(demo.task.taskId===10201) demo.task.curProgress=2;
          reply('LS2C_C2LS_UpgradeBeach_Ack',{ackCode:1,beachLevel,consumeList:[{ItemId:1,ItemCount:1000},{ItemId:4001,ItemCount:3,ItemType:107}]});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
        } break;
        case 11080: if(demoLogic) return reply('LS2C_GetTradeShipInfo_Ack',{
          ackCode:1,tradeShipInfo:portTile?.Status===1?[demoShip,{shipId:2,state:0,cargoHold:[]},{shipId:3,state:0,cargoHold:[]}]:[],isDailyLimitEnabled:false
        }); break;
        case 11081: if(demoLogic) {
          if(portTile?.Status!==1 || msg.data.shipId!==1 || demoShip.state!==1) return reply('LS2C_TradeShipOrder_Ack',{ackCode:2});
          const ids=msg.data.cargoHoldId||[];
          if(!ids.length || new Set(ids).size!==ids.length || ids.some(id=>!demoShip.cargoHold.some(h=>h.cargoHoldId===id && !h.isCompleted)))
            return reply('LS2C_TradeShipOrder_Ack',{ackCode:3,tradeShipInfo:demoShip,requestCargoHoldId:ids});
          const cost=500*ids.length; // four copies of old order 1101201, a fixed demo choice
          if(demo.coin<cost) return reply('LS2C_TradeShipOrder_Ack',{ackCode:4});
          demo.coin-=cost;updateNpcProgress();
          demoShip.cargoHold=demoShip.cargoHold.map(h=>ids.includes(h.cargoHoldId)?{...h,isCompleted:true}:h);
          if(demoShip.cargoHold.every(h=>h.isCompleted)) demoShip.state=2;
          reply('LS2C_TradeShipOrder_Ack',{ackCode:1,tradeShipInfo:demoShip,cargoHoldId:ids,requestCargoHoldId:ids,consumeList:[{ItemId:1,ItemCount:cost}],experienceList:[]});
          return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
        } break;
        case 11082: if(demoLogic) {
          if(portTile?.Status!==1 || msg.data.shipId!==1 || demoShip.state!==2) return reply('LS2C_StartTradeShip_Ack',{ackCode:2});
          const now=Math.floor(Date.now()/1000);
          demoShip={...demoShip,state:3,departTime:now,returnTime:now+5,todaySentCount:demoShip.todaySentCount+1};
          if(demo.task.taskId===10111) demo.task.curProgress=1;
          if(demo.task.taskId===10131) demo.task.curProgress=Math.min(2,demoShip.todaySentCount);
          reply('LS2C_StartTradeShip_Ack',{ackCode:1,tradeShipInfo:demoShip,isDailyLimitEnabled:false});
          return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
        } break;
        case 11083: if(demoLogic) {
          if(portTile?.Status!==1 || msg.data.shipId!==1 || demoShip.state!==3 || Math.floor(Date.now()/1000)<demoShip.returnTime)
            return reply('LS2C_ClaimTradeShipReward_Ack',{ackCode:2});
          // Reward for four copies of order 1101201: 3 shovels apiece.
          demo.items[2001]=(demo.items[2001]||0)+12;
          const sent=demoShip.todaySentCount;
          demoShip={...makeFirstShip(),todaySentCount:sent};
          return reply('LS2C_ClaimTradeShipReward_Ack',{ackCode:1,tradeShipInfo:demoShip,obtainList:[{ItemId:2001,ItemCount:12,ItemType:103}]});
        } break;
        case 12022: if(demoLogic) return reply('LS2C_GetProductionBuildingList_Ack',{ackCode:1,buildingList:demoBuildings()}); break;
        case 12023: if(demoLogic) {
          if(msg.data.buildingId===2020) {
            if(!secondFarmBuilding) return reply('LS2C_MushroomUpDownProductionBuilding_Ack',{ackCode:3});
            const mushroom=demoMushrooms.find(m=>m.MushroomId===msg.data.mushroomId);
            if(!mushroom || (msg.data.isUp && (secondFarmBuilding.MushroomId || mushroom.UsageStatus!==1 || isBeachCarrying(mushroom.MushroomId))) || (!msg.data.isUp && secondFarmBuilding.MushroomId!==mushroom.MushroomId)) return reply('LS2C_MushroomUpDownProductionBuilding_Ack',{ackCode:2});
            mushroom.UsageStatus=msg.data.isUp?101:1;
            secondFarmNextCollectMs=msg.data.isUp?Date.now()+1000:0;
            Object.assign(secondFarmBuilding,{MushroomId:msg.data.isUp?mushroom.MushroomId:'',MushroomConfigId:msg.data.isUp?mushroom.MushroomConfigId:0,MushroomScore:msg.data.isUp?mushroom.Score:0,ProduceTime:Math.floor(Date.now()/1000),ProduceCount:0});
            const changed=demo.task.taskId===10171 && msg.data.isUp;
            if(changed) demo.task.curProgress=1;
            reply('LS2C_MushroomUpDownProductionBuilding_Ack',{ackCode:1,buildingInfo:secondFarmBuilding});
            reply('LS2C_NoticeSyncMushroomData',{mushroom});
            if(changed) return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
            return;
          }
          if(msg.data.buildingId!==2010 || !demo.building) return reply('LS2C_MushroomUpDownProductionBuilding_Ack',{ackCode:3});
          if(msg.data.mushroomId!==demoMushroom.MushroomId || (msg.data.isUp && (demo.building.MushroomId || demoMushroom.UsageStatus!==1 || isBeachCarrying(msg.data.mushroomId))) || (!msg.data.isUp && demo.building.MushroomId!==demoMushroom.MushroomId)) return reply('LS2C_MushroomUpDownProductionBuilding_Ack',{ackCode:2});
          demoMushroom.UsageStatus=msg.data.isUp?101:1;
          demo.nextCollectMs=msg.data.isUp?Date.now()+1000:0;
          Object.assign(demo.building, {MushroomId:msg.data.isUp?demoMushroom.MushroomId:'',MushroomConfigId:msg.data.isUp?10010:0,MushroomScore:msg.data.isUp?100:0,ProduceTime:Math.floor(Date.now()/1000),ProduceCount:0});
          reply('LS2C_MushroomUpDownProductionBuilding_Ack',{ackCode:1,buildingInfo:demo.building});
          return reply('LS2C_NoticeSyncMushroomData',{mushroom:demoMushroom});
        } break;

        case 12024: if(demoLogic) {
          if(msg.data.buildingId===2020) {
            if(!secondFarmBuilding) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:2});
            const level=secondFarmBuilding.BuildingLevel;
            if(level<1 || level>=4) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:7});
            if(level>=2 && demo.prosperity<490) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:4});
            const cost=level*1000;
            if(demo.coin<cost) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:5});
            demo.coin-=cost;secondFarmBuilding.BuildingLevel=level+1;demo.prosperity+=15;updateNpcProgress();
            if(demo.task.taskId===10181) demo.task.curProgress=level+1;
            reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:1,buildingInfo:secondFarmBuilding,consumeList:[{ItemId:1,ItemCount:cost}]});
            reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
            return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
          }
          if(msg.data.buildingId!==2010 || !demo.building) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:2});
          // The client uses the current level's cost. Only 1 -> 2 and
          // 2 -> 3 are simulated, using old exchanges 401001 and 401002.
          const level=demo.building.BuildingLevel;
          if(level!==1 && level!==2) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:7});
          const cost=level===1?1000:2000;
          if(demo.coin<cost) return reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:5});
          demo.coin-=cost;
          demo.building.BuildingLevel=level+1;
          demo.prosperity+=15; // cfg_gdprosperity sums 0, 15, 30
          updateNpcProgress();
          if((demo.task.taskId===10051 && level===1) || (demo.task.taskId===10081 && level===2)) demo.task.curProgress=level+1;
          reply('LS2C_ProductionBuildingLevelUp_Ack',{ackCode:1,buildingInfo:demo.building,consumeList:[{ItemId:1,ItemCount:cost}]});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
        } break;
        case 12025: if(demoLogic) {
          if(msg.data.buildingId===2020) {
            if(!secondFarmBuilding) return reply('LS2C_CollectProductionBuilding_Ack',{ackCode:2});
            if(!secondFarmBuilding.MushroomId || Date.now()<secondFarmNextCollectMs) return reply('LS2C_CollectProductionBuilding_Ack',{ackCode:4});
            // As with the first farm, fixed one-second / three-coin output is
            // a test rule, not a reconstruction of old production economics.
            secondFarmNextCollectMs=Date.now()+1000;secondFarmBuilding.ProduceTime=Math.floor(Date.now()/1000);
            demo.coin+=3;updateNpcProgress();
            reply('LS2C_CollectProductionBuilding_Ack',{ackCode:1,buildingInfo:secondFarmBuilding,obtainList:[{ItemId:1,ItemCount:3}]});
            return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          }
          if(msg.data.buildingId!==2010 || !demo.building) return reply('LS2C_CollectProductionBuilding_Ack',{ackCode:2});
          // One test harvest after one second; 3 coins is the client's rounded
          // output for cfg 2010 level 1 and this fixture's score 100. It stays
          // fixed after an upgrade, not a reconstruction of server economics.
          const now=Math.floor(Date.now()/1000);
          if(!demo.building.MushroomId || Date.now()<demo.nextCollectMs) return reply('LS2C_CollectProductionBuilding_Ack',{ackCode:4});
          demo.building.ProduceTime=now;
          demo.nextCollectMs=Date.now()+1000;
          demo.coin+=3;
          updateNpcProgress();
          const questChanged=[10011,10041].includes(demo.task.taskId) && demo.task.curProgress===0;
          if(questChanged) demo.task.curProgress=1;
          reply('LS2C_CollectProductionBuilding_Ack',{ackCode:1,buildingInfo:demo.building,obtainList:[{ItemId:1,ItemCount:3}]});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          if(questChanged || demo.npcTasks.length) return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
          return;
        } break;
        case 12038: if(demoLogic) return reply('LS2C_GetMapTileList_Ack',{ackCode:1,mapTileInfoList:demoTiles()}); break;
        case 12039: if(demoLogic) {
          if(msg.data.tileId===2020) {
            if(secondFarmTile) return reply('LS2C_ExpandMapTile_Ack',{ackCode:3});
            if(demo.tile?.Status!==1 || demo.task.taskId!==10161) return reply('LS2C_ExpandMapTile_Ack',{ackCode:5});
            if(demo.prosperity<450) return reply('LS2C_ExpandMapTile_Ack',{ackCode:7});
            if(demo.coin<2000 || (demo.items[2001]||0)<5) return reply('LS2C_ExpandMapTile_Ack',{ackCode:4});
            const mushroom=demoMushrooms.find(m=>m.MushroomId===msg.data.mushroomId && m.UsageStatus===1 && !isBeachCarrying(m.MushroomId));
            if(!mushroom) return reply('LS2C_ExpandMapTile_Ack',{ackCode:6});
            demo.coin-=2000;demo.items[2001]-=5;updateNpcProgress();mushroom.UsageStatus=3; // old enum buildState
            secondFarmUnlockAtMs=Date.now()+20000;
            secondFarmTile={TileId:2020,Status:2,UnlockTime:Math.ceil(secondFarmUnlockAtMs/1000),MushroomId:mushroom.MushroomId};
            reply('LS2C_ExpandMapTile_Ack',{ackCode:1,mapTileInfoList:demoTiles(),consumeList:[{ItemId:1,ItemCount:2000},{ItemId:2001,ItemCount:5,ItemType:103}]});
            reply('LS2C_NoticeSyncMushroomData',{mushroom});
            return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          }
          if(msg.data.tileId===4010) {
            if(beachTile) return reply('LS2C_ExpandMapTile_Ack',{ackCode:3});
            // Config 4010: 325 prosperity, exchange 3100 and five seconds.
            // The quest prerequisite is a local-demo assumption, not a recovered rule.
            if(demo.task.taskId!==10121 || portTile?.Status!==1) return reply('LS2C_ExpandMapTile_Ack',{ackCode:5});
            if(demo.prosperity<325) return reply('LS2C_ExpandMapTile_Ack',{ackCode:7});
            if(demo.coin<2000 || (demo.items[2001]||0)<1) return reply('LS2C_ExpandMapTile_Ack',{ackCode:4});
            const mushroom=demoMushrooms.find(m=>m.MushroomId===msg.data.mushroomId && m.UsageStatus===1 && !isBeachCarrying(m.MushroomId));
            if(!mushroom) return reply('LS2C_ExpandMapTile_Ack',{ackCode:6});
            demo.coin-=2000;demo.items[2001]--;updateNpcProgress();
            beachUnlockAtMs=Date.now()+5000;
            beachTile={TileId:4010,Status:2,UnlockTime:Math.ceil(beachUnlockAtMs/1000),MushroomId:mushroom.MushroomId};
            reply('LS2C_ExpandMapTile_Ack',{ackCode:1,mapTileInfoList:demoTiles(),consumeList:[{ItemId:1,ItemCount:2000},{ItemId:2001,ItemCount:1,ItemType:103}]});
            return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          }
          if (msg.data.tileId===3010) {
            if(portTile) return reply('LS2C_ExpandMapTile_Ack',{ackCode:3});
            if(demo.task.taskId!==10111 || demo.prosperity<240) return reply('LS2C_ExpandMapTile_Ack',{ackCode:7});
            if(demo.coin<2000) return reply('LS2C_ExpandMapTile_Ack',{ackCode:4});
            const mushroom=demoMushrooms.find(m=>m.MushroomId===msg.data.mushroomId && m.UsageStatus===1 && !isBeachCarrying(m.MushroomId));
            if(!mushroom) return reply('LS2C_ExpandMapTile_Ack',{ackCode:6});
            demo.coin-=2000;updateNpcProgress();
            portUnlockAtMs=Date.now()+3000;
            portTile={TileId:3010,Status:2,UnlockTime:Math.ceil(portUnlockAtMs/1000),MushroomId:mushroom.MushroomId};
            reply('LS2C_ExpandMapTile_Ack',{ackCode:1,mapTileInfoList:demoTiles(),consumeList:[{ItemId:1,ItemCount:2000}]});
            return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          }
          if (msg.data.tileId!==2010) return reply('LS2C_ExpandMapTile_Ack',{ackCode:2});
          if (demo.tile) return reply('LS2C_ExpandMapTile_Ack',{ackCode:3});
          if (demo.coin<500) return reply('LS2C_ExpandMapTile_Ack',{ackCode:4});
          if (msg.data.mushroomId!==demoMushroom.MushroomId) return reply('LS2C_ExpandMapTile_Ack',{ackCode:6});
          demo.coin-=500;
          updateNpcProgress();
          demo.tileUnlockAtMs=Date.now()+2000;
          demo.tile={TileId:2010,Status:2,UnlockTime:Math.ceil(demo.tileUnlockAtMs/1000),MushroomId:demoMushroom.MushroomId};
          reply('LS2C_ExpandMapTile_Ack',{ackCode:1,mapTileInfoList:demoTiles(),consumeList:[{ItemId:1,ItemCount:500}]});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1});
          if(demo.npcTasks.length) return reply('LS2C_SyncTaskState',{taskList:demo.npcTasks});
          return;
        } break;
        case 12040: if(demoLogic) {
          if(msg.data.tileId===2020) {
            if(!secondFarmTile) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:2});
            if(secondFarmTile.Status!==2 || Date.now()<secondFarmUnlockAtMs) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:3});
            const mushroom=demoMushrooms.find(m=>m.MushroomId===secondFarmTile.MushroomId);
            secondFarmTile={TileId:2020,Status:1};secondFarmBuilding={BuildingId:2020,BuildingLevel:1};demo.prosperity+=110;
            if(mushroom) mushroom.UsageStatus=1;
            if(demo.task.taskId===10161) demo.task.curProgress=1;
            reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:1,mapTileInfoList:demoTiles(),buildingList:demoBuildings(),functionIdList:demoFunctions(),obtainList:[]});
            if(mushroom) reply('LS2C_NoticeSyncMushroomData',{mushroom});
            reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
            return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
          }
          if(msg.data.tileId===4010) {
            if(!beachTile) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:2});
            if(beachTile.Status!==2 || Date.now()<beachUnlockAtMs) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:3});
            beachTile={TileId:4010,Status:1};demo.prosperity+=100;
            reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:1,mapTileInfoList:demoTiles(),buildingList:demoBuildings(),functionIdList:demoFunctions(),obtainList:[]});
            return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          }
          if(msg.data.tileId===3010) {
            if(!portTile) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:2});
            if(portTile.Status!==2 || Date.now()<portUnlockAtMs) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:3});
            portTile={TileId:3010,Status:1};
            demo.prosperity+=100;
            reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:1,mapTileInfoList:demoTiles(),buildingList:demoBuildings(),functionIdList:demoFunctions(),obtainList:[]});
            return reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          }
          if (msg.data.tileId!==2010 || !demo.tile) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:2});
          if (demo.tile.Status!==2 || Date.now()<demo.tileUnlockAtMs) return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:3});
          demo.tile={TileId:2010,Status:1};
          demo.building={BuildingId:2010,BuildingLevel:1};
          if(beachNewbieTask) beachNewbieTask.curProgress=1;
          demo.prosperity+=110; // cfg_gdextend 2010 prosperityAward
          return reply('LS2C_ExpandMapTileConfirm_Ack',{ackCode:1,mapTileInfoList:demoTiles(),buildingList:demoBuildings(),functionIdList:[18],obtainList:[]});
        } break;
        case 12010: if(demoLogic) {
          const id=msg.data.guideStageId;
          if(!demo.guideStages.includes(id)) demo.guideStages.push(id);
          return reply('LS2C_SetGuideFinish_Ack',{ackCode:1,guideStageId:id});
        } break;
        // Fixture uses the first quest row in the old mirror, not a recovered player save.
        case 11068: if(demoLogic) return reply('LS2C_GetTaskList_Ack',{ackCode:1,taskList:demoTasks()}); break;
        case 11069: if(demoLogic) {
          const taskId=msg.data.taskId;
          if(taskId===2006) {
            if(!beachNewbieTask) return reply('LS2C_GetTaskReward_Ack',{ackCode:2,taskId});
            if(beachTile?.Status!==1 || beachNewbieTask.curProgress<1) return reply('LS2C_GetTaskReward_Ack',{ackCode:3,taskId});
            const helper={MushroomId:'local-test-beach-helper',MushroomConfigId:20010,Name:'金针菇菇',UsageStatus:1,MushroomLevel:1,GrowthValue:6,Score:200};
            beachNewbieTask=null;demoMushrooms.push(helper);
            return reply('LS2C_GetTaskReward_Ack',{ackCode:1,taskId,obtainList:[{ItemId:130074,ItemCount:1,ItemType:200}],consumeList:[],mushroomList:[helper],functionIdList:[]});
          }
          const npcTask=demo.npcTasks.find(task=>task.taskId===taskId);
          if(npcTask) {
            if(demo.coin<npcTask.demand) return reply('LS2C_GetTaskReward_Ack',{ackCode:3,taskId});
            // Old configuration gives the cost and egg item for each NPC.
            // Instance attributes and progress rules remain demo fixtures.
            const npcRewards={
              2001:{index:2,config:10020,name:'紫花菇菇',growth:3,item:130071},
              2002:{index:3,config:10030,name:'红伞菇菇',growth:3,item:130072},
              2003:{index:4,config:10040,name:'蓝胖菇菇',growth:4,item:130073},
            };
            const r=npcRewards[taskId];
            const rescued={MushroomId:`local-test-mushroom-${r.index}`,MushroomConfigId:r.config,Name:r.name,UsageStatus:1,MushroomLevel:1,GrowthValue:r.growth,Score:100};
            demo.coin-=npcTask.demand;
            demoMushrooms.push(rescued);
            demo.npcTasks=demo.npcTasks.filter(task=>task.taskId!==taskId);
            updateNpcProgress();
            const rescueDemand={10021:2,10061:3,10091:4}[demo.task.taskId];
            if(rescueDemand) demo.task.curProgress=Math.min(demoMushrooms.length,rescueDemand);
            reply('LS2C_GetTaskReward_Ack',{ackCode:1,taskId,obtainList:[{ItemId:r.item,ItemCount:1,ItemType:200}],consumeList:[{ItemId:1,ItemCount:npcTask.demand}],mushroomList:[rescued],functionIdList:[]});
            reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
            return reply('LS2C_SyncTaskState',{taskList:demoTasks()});
          }
          if(taskId!==demo.task.taskId) return reply('LS2C_GetTaskReward_Ack',{ackCode:2,taskId});
          if(![10011,10021,10031,10041,10051,10061,10071,10081,10091,10101,10111,10121,10131,10141,10151,10161,10171,10181,10191,10201,10211,10221].includes(taskId) || demo.task.curProgress<demo.task.demand) return reply('LS2C_GetTaskReward_Ack',{ackCode:3,taskId});
          // Quest rewards and successor IDs are from old cfg_gditemexchange /
          // cfg_gdtask; this is a narrow connection-scoped test sequence.
          const reward=[10191,10221].includes(taskId)?4500:[10161,10171].includes(taskId)?4000:[10121,10141].includes(taskId)?3500:[10101,10111].includes(taskId)?3000:[10071,10081].includes(taskId)?2500:([10051,10061].includes(taskId)?2000:([10031,10041].includes(taskId)?1500:1000));
          if([10091,10131,10181,10201].includes(taskId)) demo.items[4006]=(demo.items[4006]||0)+10;
          else if([10151,10211].includes(taskId)) demo.items[4000]=(demo.items[4000]||0)+5;
          else demo.coin+=reward;
          updateNpcProgress();
          demo.task=taskId===10011
            ? {taskId:10021,functionType:1,taskType:7,action:[],demand:2,rewardId:1010021,desc:'解救1个蘑菇',curProgress:demoMushrooms.length>=2?2:0}
            : taskId===10021
            ? {taskId:10031,functionType:1,taskType:10,action:[],demand:1,rewardId:1010031,desc:'清理1个小石头',curProgress:rockClearCount>0?1:0}
            : taskId===10031
            ? {taskId:10041,functionType:1,taskType:1,action:[1],demand:1,rewardId:1010041,desc:'收获1次金币',curProgress:0}
            : taskId===10041
            ? {taskId:10051,functionType:1,taskType:26,action:[2010],demand:2,rewardId:1010051,desc:'将农田1升至2级',curProgress:demo.building?.BuildingLevel||0}
            : taskId===10051
            ? {taskId:10061,functionType:1,taskType:7,action:[],demand:3,rewardId:1010061,desc:'解救1个蘑菇',curProgress:Math.min(demoMushrooms.length,3)}
            : taskId===10061
            ? {taskId:10071,functionType:1,taskType:10,action:[],demand:1,rewardId:1010071,desc:'清理1个小石头',curProgress:0}
            : taskId===10071
            ? {taskId:10081,functionType:1,taskType:26,action:[2010],demand:3,rewardId:1010081,desc:'将农田1升至3级',curProgress:demo.building?.BuildingLevel||0}
            : taskId===10081
            ? {taskId:10091,functionType:1,taskType:7,action:[],demand:4,rewardId:1010091,desc:'解救1个蘑菇',curProgress:Math.min(demoMushrooms.length,4)}
            : taskId===10091
            ? {taskId:10101,functionType:1,taskType:19,action:[],demand:1,rewardId:1010101,desc:'开启蘑菇屋,孵化1次蘑菇',curProgress:0}
            : taskId===10101
            ? {taskId:10111,functionType:1,taskType:25,action:[],demand:1,rewardId:1010111,desc:'修复港口,发送1次贸易船',curProgress:0}
            : taskId===10111
            ? {taskId:10121,functionType:1,taskType:15,action:[],demand:1,rewardId:1010121,desc:'建造沙滩,完成1次搬运',curProgress:Math.min(beachCarryCount,1)}
            : taskId===10121
            ? {taskId:10131,functionType:1,taskType:25,action:[],demand:2,rewardId:1010131,desc:'发送第2艘贸易船',curProgress:Math.min(demoShip.todaySentCount,2)}
            : taskId===10131
            ? {taskId:10141,functionType:1,taskType:19,action:[],demand:1,rewardId:1010141,desc:'去孵化屋孵化1次蘑菇',curProgress:0}
            : taskId===10141
            ? {taskId:10151,functionType:1,taskType:23,action:[],demand:2,rewardId:1010151,desc:'将蘑菇屋升至2级',curProgress:demoGachaLevel}
            : taskId===10151
            ? {taskId:10161,functionType:1,taskType:28,action:[2020],demand:1,rewardId:1010161,desc:'开垦农田2',curProgress:secondFarmTile?.Status===1?1:0}
            : taskId===10161
            ? {taskId:10171,functionType:1,taskType:6,action:[2020],demand:1,rewardId:1010171,desc:'农田2上阵1个蘑菇',curProgress:secondFarmBuilding?.MushroomId?1:0}
            : taskId===10171
            ? {taskId:10181,functionType:1,taskType:26,action:[2020],demand:4,rewardId:1010181,desc:'农田2升至4级',curProgress:secondFarmBuilding?.BuildingLevel||0}
            : taskId===10181
            ? {taskId:10191,functionType:1,taskType:19,action:[],demand:1,rewardId:1010191,desc:'去蘑菇屋孵化1次蘑菇',curProgress:0}
            : taskId===10191
            ? {taskId:10201,functionType:1,taskType:14,action:[],demand:2,rewardId:1010201,desc:'将沙滩升至2级',curProgress:beachTile?.Status===1?beachLevel:0}
            : taskId===10201
            ? {taskId:10211,functionType:1,taskType:23,action:[],demand:3,rewardId:1010211,desc:'将蘑菇屋升至3级',curProgress:demoGachaLevel}
            : taskId===10211
            ? {taskId:10221,functionType:1,taskType:15,action:[],demand:1,rewardId:1010221,desc:'完成1次沙滩搬运',curProgress:0}
            : {taskId:10231,functionType:1,taskType:25,action:[],demand:3,rewardId:1010231,desc:'发送第3艘贸易船',curProgress:Math.min(demoShip.todaySentCount,3)};
          const questObtain=[10091,10131,10181,10201].includes(taskId)?[{ItemId:4006,ItemCount:10,ItemType:107}]:[10151,10211].includes(taskId)?[{ItemId:4000,ItemCount:5,ItemType:108}]:[{ItemId:1,ItemCount:reward}];
          reply('LS2C_GetTaskReward_Ack',{ackCode:1,taskId,taskState:demo.task,obtainList:questObtain,consumeList:[],mushroomList:[],functionIdList:[]});
          reply('LS2C_SyncGameData',{coin:demo.coin,level:1,prosperity:demo.prosperity});
          if(demo.npcTasks.length) return reply('LS2C_SyncTaskState',{taskList:demo.npcTasks});
          return;
        } break;

        case 11126: if(demoLogic) return reply('LS2C_GetAllShopInfo_Ack',{ackCode:1,shopInfoList:[]}); break;
        case 12223: if(demoLogic) return reply('LS2C_GetOutsideSDKTaskInfo_Ack',{ackCode:1,taskList:[]}); break;
        case 11117: if(demoLogic) return reply('LS2C_GetGiftSkuList_Ack',{code:1,configGiftSku:[],configDaysGift:[],configDirectGift:[]}); break;
        case 11118: return reply('LS2C_GetGiftInfo_Ack',{code:1,claimableGiftList:[],purchasableGiftList:[],entitlementList:[]});
        case 12088: if(demoLogic) return reply('LS2C_GetActivitySyncList_Ack',{ackCode:1,activityList:[]}); break;

        case 11031: if(demoLogic) return reply('LS2C_GetVisitLog_Ack',{ackCode:1,visitLogList:[]}); break;
        case 12076: if(demoLogic) return reply('LS2C_SignInInfo',{ackCode:1}); break;
        case 12046: if(demoLogic) return reply('LS2C_GetMushroomCollectionInfo_Ack',{ackCode:1}); break;
        case 11020: if(demoLogic) return reply('LS2C_GetMushroomCodexInfo_Ack',{ackCode:1}); break;

        // Basic fixtures; local-demo has connection-scoped mushrooms and coins.
        case 11004: return reply('LS2C_GetMushroomList_Ack',{ackCode:1,mushroomList:demoLogic?demoMushrooms:[]});
        case 11058: return reply('LS2C_GetItemList_Ack',{ackCode:1,items:demoLogic?[{ItemId:1,ItemCount:demo.coin},...Object.entries(demo.items).map(([id,count])=>({ItemId:Number(id),ItemCount:count,ItemType:Number(id)===2001?103:Number(id)===4000?108:107}))]:[]});
        case 11096: return reply('LS2C_GetMailListAck',{code:0,mailList:[]});
        default: console.log('[unsupported opcode]', msg.opCode, msg.name); if(!demoLogic) return close(1008); return;
      }
      // A local-demo-only case was requested on the strict endpoint.
      if (!demoLogic) {
        console.log('[strict endpoint rejected opcode]', msg.opCode, msg.name);
        return close(1008);
      }
    } catch(e) { console.error('[ws]',e.message); close(1002); }
  });
  if(conn) {
    reply('LS2C_LoginSuccess',{ackCode:1,sessionId:crypto.randomUUID(),msgNo:0},true);
    // Feed any pipelined frame only after conn is ready.
    if(head?.length) socket.emit('data', head);
  }
});
const port = Number(process.env.PORT || 3000);
server.listen(port,'0.0.0.0',()=>console.log(`Local acceptance preview listening on ${port}`));
