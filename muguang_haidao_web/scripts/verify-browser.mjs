// Optional browser smoke test. Runtime has no browser dependency; point this at
// an installed playwright-core and Chromium executable via environment vars.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {referenceReady} from './prepare-reference.mjs';
const modulePath=process.env.PLAYWRIGHT_CORE_PATH;
const executablePath=process.env.BROWSER_EXECUTABLE;
if (!modulePath || !executablePath) throw Error('请设置 PLAYWRIGHT_CORE_PATH（playwright-core 入口文件）和 BROWSER_EXECUTABLE（Chromium 路径）');
if(!referenceReady()) throw Error('请先运行 npm run prepare-reference 以提供 b5d00 bundle');
const playwright=await import(pathToFileURL(modulePath).href);
const port=31000+Math.floor(Math.random()*20000);
const child=spawn(process.execPath,['server/index.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
let browser;let serverLog="";
child.stdout.on('data', chunk => { serverLog += chunk.toString(); });
try {
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('服务启动失败')}),new Promise((_,reject)=>setTimeout(()=>reject(Error('服务启动超时')),10000).unref())]);
  browser=await playwright.chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:750,height:1334}});const log=[];
  page.on('console',msg=>log.push(msg.text()));
  await page.goto(`http://127.0.0.1:${port}/native223-scene/`);
  await page.waitForFunction(()=>document.querySelector('#gameCanvas')?.width>0);
  const deadline=Date.now()+15000;
  while(Date.now()<deadline && !log.some(x=>x.includes('subpackage evaluated OK'))) await page.waitForTimeout(200);
  assert(log.some(x=>x.includes('LoadScene db://assets/scene/main.scene')),'223 主场景未加载');
  assert(log.some(x=>x.includes('subpackage evaluated OK')),'223 script 分包未执行');
  assert((await page.screenshot()).length>20000,'场景截图疑似空白');
  assert.match(await page.locator('#notice').textContent(),/仅加载场景诊断/);
  console.log('通过：Chromium 启动 223 原版主场景并执行 script 分包（仅场景诊断，不代表玩法可用）。');

  // 223 standard-start UI click smoke test. The viewport is fixed before
  // navigation because the engine captures system info at startup; changing
  // it afterwards breaks hit testing even though the canvas still renders.
  const clickPage=await browser.newPage({viewport:{width:750,height:1334}});
  const clickLogStart=serverLog.length;
  await clickPage.goto(`http://127.0.0.1:${port}/native223/`);
  const clickReady=Date.now()+40000;
  while(Date.now()<clickReady && !serverLog.slice(clickLogStart).includes('11068 C2LS_GetTaskList')) await clickPage.waitForTimeout(200);
  assert(serverLog.slice(clickLogStart).includes('11068 C2LS_GetTaskList'),'223 标准启动未完成初始化');
  await clickPage.waitForTimeout(3000);
  await clickPage.mouse.click(375,615); // wake the sleeping mushroom
  await clickPage.waitForTimeout(6000);
  await clickPage.mouse.click(375,450); // open the farm build panel
  await clickPage.waitForTimeout(6000);
  await clickPage.mouse.click(380,920); // confirm reclamation
  const expanded=Date.now()+10000;
  while(Date.now()<expanded && !serverLog.slice(clickLogStart).includes('12039 C2LS_ExpandMapTile')) await clickPage.waitForTimeout(200);
  assert(serverLog.slice(clickLogStart).includes('12039 C2LS_ExpandMapTile'),'223 UI 点击未触发开垦请求');
  assert((await clickPage.screenshot()).length>20000,'223 点击后截图疑似空白');
  await clickPage.close();
  console.log('通过：223 标准启动 UI 点击链路（叫醒蘑菇→锤子→开垦）触发 C2LS_ExpandMapTile。');
  if (process.env.ONLY_223 === '1') {
    await browser.close(); browser=null; child.kill();
    console.log('通过：仅运行 223 场景与 UI 点击回归。');
    process.exit(0);
  }

  const oldPage=await browser.newPage({viewport:{width:750,height:1334}});const oldLog=[];
  const oldServerStart=serverLog.length;
  oldPage.on('console',msg=>oldLog.push(msg.text()));
  oldPage.on('pageerror',error=>oldLog.push(`PAGE ERROR: ${error.stack||error.message}`));
  await oldPage.goto(`http://127.0.0.1:${port}/play/`);
  const oldDeadline=Date.now()+30000;
  while(Date.now()<oldDeadline && !serverLog.slice(oldServerStart).includes('11068 C2LS_GetTaskList')) await oldPage.waitForTimeout(200);
  assert(oldLog.some(x=>x.includes('LoadScene game')),'旧版游戏场景未加载');
  assert(oldLog.some(x=>x.includes('[WS] OPEN')),'旧版模拟服务未连接');
  assert(serverLog.slice(oldServerStart).includes('12038 C2LS_GetMapTileList') && serverLog.slice(oldServerStart).includes('11068 C2LS_GetTaskList'),'旧版地图初始化未完成');
  await oldPage.evaluate(()=>{window.__touchTest=null;wx.onTouchStart(e=>{window.__touchTest=e.changedTouches[0]})});
  await oldPage.mouse.click(550,300);
  const touch=await oldPage.evaluate(()=>window.__touchTest);
  assert(touch && Math.abs(touch.clientX-550)<2 && Math.abs(touch.clientY-300)<2,'浏览器指针未转发至 wx touch');
  // The engine copies downloaded binary files into a virtual cache and may
  // reload them much later. Assert real bytes, not merely callback success.
  const cacheCheck=await oldPage.evaluate(async()=>{
    const url='/assets/main/logo.60ff9.png',dest='wxfile://usr/test-copy.png',dest2='wxfile://usr/test-copy-2.png';
    const expected=new Uint8Array(await (await fetch(url)).arrayBuffer());
    await new Promise((resolve,reject)=>window.fsUtils.copyFile(url,dest,e=>e?reject(e):resolve()));
    await new Promise((resolve,reject)=>wx.getFileSystemManager().copyFile({srcPath:dest,destPath:dest2,success:resolve,fail:reject}));
    const actual=new Uint8Array(await new Promise((resolve,reject)=>wx.getFileSystemManager().readFile({filePath:dest2,success:r=>resolve(r.data),fail:reject})));
    const direct='wxfile://usr/test-download.png';
    await new Promise((resolve,reject)=>window.fsUtils.downloadFile(url,direct,null,null,e=>e?reject(e):resolve()));
    const downloaded=new Uint8Array(await new Promise((resolve,reject)=>wx.getFileSystemManager().readFile({filePath:direct,success:r=>resolve(r.data),fail:reject})));
    async function loadImage(image) {
      return new Promise(resolve=>{image.onload=()=>resolve(image.naturalWidth>0);image.onerror=()=>resolve(false);image.src=dest2;});
    }
    const imageLoaded=await loadImage(wx.createImage()) && await loadImage(new Image());
    const missing=await new Promise(resolve=>window.fsUtils.copyFile('/asset-that-does-not-exist', 'wxfile://usr/no-file',e=>resolve(!!e)));
    const missingDownload=await Promise.race([
      new Promise(resolve=>window.fsUtils.downloadFile('/asset-that-does-not-exist','wxfile://usr/no-download',null,null,e=>resolve(!!e))),
      new Promise(resolve=>setTimeout(()=>resolve(false),5000))
    ]);
    return {same:actual.length===expected.length && actual.every((x,i)=>x===expected[i]),downloadSame:downloaded.length===expected.length && downloaded.every((x,i)=>x===expected[i]),imageLoaded,length:actual.length,missing,missingDownload};
  });
  assert(cacheCheck.same && cacheCheck.downloadSame && cacheCheck.imageLoaded && cacheCheck.length>0 && cacheCheck.missing && cacheCheck.missingDownload,`虚拟文件缓存复制、图片加载不完整或缺失文件未报错: ${JSON.stringify(cacheCheck)}`);
  assert((await oldPage.screenshot()).length>20000,'旧版场景截图疑似空白');
  console.log('通过：旧版游戏场景加载、本地 WS、地图初始化及指针事件桥接（不代表玩法验收通过）。');
  // Exercise the original client tutorial with the explicitly limited local fixture.
  // Wait for the guide state rather than guessing animation/load timings.
  await oldPage.evaluate(async()=>{window.__testGuide=(await System.import('chunks:///_virtual/GuideManager.ts')).GuideMgr});
  const waitGuide=async id=>{try { await oldPage.waitForFunction(id=>window.__testGuide?.guideId===id && window.__testGuide?._runtime.session?.phase==='showing',id,{timeout:20000}); } catch(e) {console.error('guide wait',id,await oldPage.evaluate(()=>({id:window.__testGuide?.guideId,phase:window.__testGuide?._runtime.session?.phase}))); await oldPage.screenshot({path:'.cache/browser-guide-failure.png'});throw e;} await oldPage.waitForTimeout(1500);};
  // Playwright's waitForFunction treats a returned Promise as truthy rather
  // than awaiting the boolean. Evaluate async imports explicitly on each poll.
  const waitState=async(fn,arg,{timeout=15000}={})=>{
    const deadline=Date.now()+timeout;
    while(Date.now()<deadline) {
      if(await oldPage.evaluate(fn,arg)) return;
      await oldPage.waitForTimeout(200);
    }
    await oldPage.screenshot({path:'.cache/browser-state-failure.png'});
    console.error('浏览器诊断:',oldLog.filter(x=>/error|失败|PAGE ERROR/i.test(x)).slice(-15));
    console.error('服务端请求尾部:',serverLog.slice(-2500));
    throw Error(`客户端状态等待超时: ${fn}`);
  };
  // A guide can become "showing" before camera movement or the target's
  // entrance animation settles. Retry only while it is still the same step.
  const clickMapGuide=async(guideId,name,id)=>{
    for(let i=0;i<8;i++) {
      if(await oldPage.evaluate(id=>window.__testGuide.guideId!==id,guideId)) return;
      const pos=await oldPage.evaluate(async({name,id})=>{
        const cc=await System.import('cc');
        const ui=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
        const panels=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
        const maskClass=(await System.import('chunks:///_virtual/LockMaskPanel.ts')).LockMaskPanel;
        const touch=ui.getPanelNode(panels.LockMaskPanel)?.getComponent(maskClass)?.nodeTouch;
        let node=touch?.activeInHierarchy?touch:null;
        let camera=node && cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & node.layer));
        // Some steps have no active mask; fall back to the registered map target.
        if(!camera) {
          const mgr=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
          camera=(await System.import('chunks:///_virtual/CameraController.ts')).default.instance.getCamera();
          node=id==null?mgr.getGuideFirstBtn(name):mgr.getGuideBtnById(name,id);
        }
        const canvas=document.querySelector('#gameCanvas');
        if(!node?.activeInHierarchy) return null;
        const p=camera.worldToScreen(node.worldPosition),r=canvas.getBoundingClientRect();
        return {x:r.left+p.x*r.width/canvas.width,y:r.top+(canvas.height-p.y)*r.height/canvas.height};
      },{name,id});
      assert(pos && pos.x>=0 && pos.x<=750 && pos.y>=0 && pos.y<=1334,`无法定位地图引导 ${name}/${id}`);
      // Click the game's real guide overlay, whose hit area can remain at a
      // different screen position than an animated map target after panning.
      await oldPage.mouse.click(pos.x,pos.y);
      await oldPage.waitForTimeout(2000);
    }
  };
  await waitGuide(10111);await oldPage.mouse.click(360,610);
  await waitGuide(10112);await oldPage.waitForTimeout(3000);await oldPage.mouse.click(375,450);
  await waitGuide(10113);await oldPage.mouse.click(375,915);
  await waitGuide(10131);await oldPage.mouse.click(375,435);
  await waitGuide(1021);await oldPage.mouse.click(375,615);
  await waitGuide(1022);await oldPage.mouse.click(610,675);
  await waitGuide(1032);await oldPage.mouse.click(375,490);
  await waitGuide(10321);
  assert(serverLog.includes('12039 C2LS_ExpandMapTile') && serverLog.includes('12040 C2LS_ExpandMapTileConfirm'));
  assert(serverLog.includes('12023 C2LS_MushroomUpDownProductionBuilding') && serverLog.includes('12025 C2LS_CollectProductionBuilding'));
  const afterHarvest=await oldPage.evaluate(async()=>{const modules=(await System.import('chunks:///_virtual/GameModules.ts')).default;const quest=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return {coin:modules.Player.PlayerData.Coin,taskId:quest.curQuest?.taskId,progress:Number(quest.curQuest?.curProgress)}});
  assert.equal(afterHarvest.coin,3);assert.equal(afterHarvest.taskId,10011);assert.equal(afterHarvest.progress,1);
  await oldPage.mouse.click(140,1118);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10021},null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward'),'点击任务未发送领取请求');
  await waitState(async()=>{const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return m.Player.PlayerData.Coin===1003},null,{timeout:15000});
  await oldPage.waitForTimeout(2500);
  const afterReward=await oldPage.evaluate(async()=>{const modules=(await System.import('chunks:///_virtual/GameModules.ts')).default;const quest=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return {coin:modules.Player.PlayerData.Coin,taskId:quest.curQuest?.taskId}});
  assert.equal(afterReward.coin,1003);assert.equal(afterReward.taskId,10021);
  // NPC task requirements come from the old client configuration; all player
  // state below is a connection-scoped demo rather than a recovered save.
  const npcState=await oldPage.evaluate(async()=>{
    const quest=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const npc=(await System.import('chunks:///_virtual/NpcManager.ts')).NpcMgr;
    const game=(await System.import('chunks:///_virtual/GameManager.ts')).default.instance;
    const task=quest.getTaskById(2001);
    return {listed:npc.listTaskId.includes(2001),progress:Number(task?.curProgress),demand:task?.demand,area:game.ExpanMgr.getExpansionComItemId(1)};
  });
  assert.deepEqual(npcState,{listed:true,progress:1003,demand:800,area:1000});
  await oldPage.mouse.click(375,1200); // dismiss the first quest reward
  await waitGuide(1071);await oldPage.waitForTimeout(4000);await clickMapGuide(1071,'btnNormalNPCPop',1); // rescue NPC 1
  await waitGuide(1081); // wait for the actual rescue animation and next tutorial
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":2001}'),'NPC 点击未发送领取请求');
  const afterRescue=await oldPage.evaluate(async()=>{
    const quest=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const npc=(await System.import('chunks:///_virtual/NpcManager.ts')).NpcMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    const modules=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return {coin:modules.Player.PlayerData.Coin,taskId:quest.curQuest?.taskId,progress:Number(quest.curQuest?.curProgress),npcPending:npc.listTaskId.includes(2001),mushroomId:mr.getMushroom('local-test-mushroom-2')?.netMrInfo?.MushroomConfigId};
  });
  assert.deepEqual(afterRescue,{coin:203,taskId:10021,progress:2,npcPending:false,mushroomId:10020});
  await oldPage.mouse.click(140,1118);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10031},null,{timeout:15000});
  await waitState(async()=>{const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return m.Player.PlayerData.Coin===1203},null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10021}'),'解救任务奖励未发送请求');
  // The second reward panel has an entrance animation before its button works.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitGuide(2031);await oldPage.waitForTimeout(4000);await clickMapGuide(2031,'btnOperation',11101); // select the rock
  await waitGuide(2032);await oldPage.mouse.click(310,550); // dispatch the idle mushroom
  await waitGuide(2051);await oldPage.waitForTimeout(4000);await clickMapGuide(2051,'btnOperationFinish',11101); // claim clear result
  await waitGuide(20511);
  assert(serverLog.includes('11072 C2LS_ClearMapItem_Start') && serverLog.includes('11073 C2LS_ClearMapItem_Finish'),'石头清理请求未完整发送');
  const afterRock=await oldPage.evaluate(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return {coin:m.Player.PlayerData.Coin,taskId:q.curQuest?.taskId,progress:Number(q.curQuest?.curProgress),status:mr.getMushroom('local-test-mushroom-2')?.netMrInfo?.UsageStatus};
  });
  assert.deepEqual(afterRock,{coin:1403,taskId:10031,progress:1,status:1});
  await oldPage.mouse.click(140,1118);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10041},null,{timeout:15000});
  await waitState(async()=>{const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return m.Player.PlayerData.Coin===2903},null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10031}'),'石头任务奖励未发送请求');
  await waitGuide(20512);await oldPage.mouse.click(375,1200);
  // Let the original soft guide focus the farm; the first click can recenter
  // the camera before the harvest bubble reaches its final screen position.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,350);
  await oldPage.waitForTimeout(5000);await oldPage.mouse.click(375,600);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10041 && Number(q.curQuest.curProgress)===1},null,{timeout:15000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(140,1118);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10051},null,{timeout:15000});
  await waitState(async()=>{const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return m.Player.PlayerData.Coin===4406},null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitGuide(1051);await oldPage.mouse.click(380,690);
  await waitGuide(1052);
  const coinBeforeUpgrade=await oldPage.evaluate(async()=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin);
  await oldPage.mouse.click(375,1130);await waitGuide(1041);
  const afterUpgrade=await oldPage.evaluate(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    const build=(await System.import('chunks:///_virtual/BuildFactoryMgr.ts')).BuildMgr;
    return {coin:m.Player.PlayerData.Coin,taskId:q.curQuest?.taskId,progress:Number(q.curQuest?.curProgress),level:build.getFactoryById(2010,true)?.BuildingLevel};
  });
  assert.deepEqual(afterUpgrade,{coin:coinBeforeUpgrade-1000,taskId:10051,progress:2,level:2});
  assert(serverLog.includes('12024 C2LS_ProductionBuildingLevelUp'),'农田升级请求未发送');
  await oldPage.mouse.click(140,1118);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10061},null,{timeout:15000});
  await waitState(async coin=>{const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return m.Player.PlayerData.Coin===coin},coinBeforeUpgrade+1000,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10051}'),'升级任务奖励未发送请求');
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitGuide(10711);
  const beforeSecondRescue=await oldPage.evaluate(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const n=(await System.import('chunks:///_virtual/NpcManager.ts')).NpcMgr;
    return {taskId:q.curQuest?.taskId,progress:Number(q.curQuest?.curProgress),npcPending:n.listTaskId.includes(2002)};
  });
  assert.deepEqual(beforeSecondRescue,{taskId:10061,progress:2,npcPending:true});
  await oldPage.waitForTimeout(4000);await clickMapGuide(10711,'btnNormalNPCPop',2);await waitGuide(10811);
  const afterSecondRescue=await oldPage.evaluate(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const n=(await System.import('chunks:///_virtual/NpcManager.ts')).NpcMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return {coin:m.Player.PlayerData.Coin,taskId:q.curQuest?.taskId,progress:Number(q.curQuest?.curProgress),npcPending:n.listTaskId.includes(2002),mushroomId:mr.getMushroom('local-test-mushroom-3')?.netMrInfo?.MushroomConfigId};
  });
  assert.deepEqual(afterSecondRescue,{coin:coinBeforeUpgrade-500,taskId:10061,progress:3,npcPending:false,mushroomId:10030});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":2002}'),'第二次解救请求未发送');
  await oldPage.mouse.click(140,1118);
  await waitState(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;return q.curQuest?.taskId===10071},null,{timeout:15000});
  await waitState(async coin=>{const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return m.Player.PlayerData.Coin===coin},coinBeforeUpgrade+1500,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10061}'),'第二次解救任务奖励未发送');
  // Close the reward and use the quest bar to return the camera to the
  // refreshed stone. This is normal (non-guide) gameplay.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitState(async()=>{
    const o=(await System.import('chunks:///_virtual/OperationMgr.ts')).OperMgr;
    return o.getItemDataList().some(x=>x.MapItemUid==='local-test-rock-2' && x.Status===0);
  },null,{timeout:15000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(5000);
  // The camera and stone entrance can still be settling after the quest-bar
  // pan. Retry the actual selection/operation clicks until the server starts.
  for(let i=0;i<5;i++) {
    const started=await oldPage.evaluate(async()=>{
      const o=(await System.import('chunks:///_virtual/OperationMgr.ts')).OperMgr;
      return o.getItemDataList().some(x=>x.MapItemUid==='local-test-rock-2' && x.Status===1);
    });
    if(started) break;
    await oldPage.mouse.click(425,720);await oldPage.waitForTimeout(2000);
    await oldPage.mouse.click(445,550);await oldPage.waitForTimeout(3000);
  }
  await waitState(async()=>{
    const o=(await System.import('chunks:///_virtual/OperationMgr.ts')).OperMgr;
    return o.getItemDataList().some(x=>x.MapItemUid==='local-test-rock-2' && x.Status===1);
  },null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(445,520);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10071 && Number(q.curQuest.curProgress)===1;
  },null,{timeout:15000});
  await waitState(async coin=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===coin,afterSecondRescue.coin+2200,{timeout:15000});
  const clearedAgain=afterSecondRescue.coin+2200; // sixth quest 2000, rock 200
  await oldPage.mouse.click(110,1110);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10081;
  },null,{timeout:15000});
  await waitState(async coin=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===coin,clearedAgain+2500,{timeout:15000});
  assert(serverLog.includes('11073 C2LS_ClearMapItem_Finish {\"mapItemUid\":\"local-test-rock-2\"}'),'第二次清理完成请求未发送');
  // The client-side task transition and coin delta above verify the reward
  // response; the request may include additional fields, so do not compare
  // an exact serialized log line.
  // Close the reward, focus the farm via the quest bar and open its upgrade
  // panel. The click may also collect a ready harvest; compare the balance
  // immediately before the upgrade rather than assuming no extra production.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(390,630);
  await oldPage.waitForTimeout(4000);
  const beforeThirdLevel=await oldPage.evaluate(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return {coin:m.Player.PlayerData.Coin,prosperity:m.Player.PlayerData.Prosperity};
  });
  assert(beforeThirdLevel.prosperity>=100,'客户端繁荣度未达到旧配置的升级门槛');
  await oldPage.mouse.click(375,1130);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const b=(await System.import('chunks:///_virtual/BuildFactoryMgr.ts')).BuildMgr;
    return q.curQuest?.taskId===10081 && Number(q.curQuest.curProgress)===3 && b.getFactoryById(2010,true)?.BuildingLevel===3;
  },null,{timeout:15000});
  await waitState(async coin=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===coin,beforeThirdLevel.coin-2000,{timeout:15000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(55,1255); // close upgrade panel
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(110,1110);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10091 && Number(q.curQuest.curProgress)===3;
  },null,{timeout:15000});
  await waitState(async coin=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===coin,beforeThirdLevel.coin+500,{timeout:15000});
  // The third NPC is already present in the local task-list fixture. Focus it
  // through the quest bar and click the original map badge, not a protocol API.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(8000);
  const beforeThirdRescue=await oldPage.evaluate(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return {coin:m.Player.PlayerData.Coin,drops:m.Player.PlayerData.getItemCntById(4006)};
  });
  await oldPage.mouse.click(330,705);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    return q.curQuest?.taskId===10091 && Number(q.curQuest.curProgress)===4 && mr.getMushroom('local-test-mushroom-4')?.netMrInfo?.MushroomConfigId===10040;
  },null,{timeout:20000});
  await waitState(async coin=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===coin,beforeThirdRescue.coin-3000,{timeout:15000});
  await oldPage.waitForTimeout(10000);await oldPage.mouse.click(110,1110);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10101 && Number(q.curQuest.curProgress)===0;
  },null,{timeout:15000});
  await waitState(async count=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.getItemCntById(4006)===count,beforeThirdRescue.drops+10,{timeout:15000});
  // Close the ninth reward only after its original panel is open and its
  // entrance animation has settled. Its callback starts the incubation guide.
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.getTopPanelName()==='GameRewardNewPanel';
  },null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitGuide(1061);await oldPage.waitForTimeout(4000);await clickMapGuide(1061,'btnIncubationRoom',null);
  await waitGuide(1063);await oldPage.waitForTimeout(4000);await clickMapGuide(1063,'btnIncubationRoom',null);
  await waitGuide(1064);await oldPage.mouse.click(235,1090);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return q.curQuest?.taskId===10101 && Number(q.curQuest.curProgress)===1 && mr.getMushroom('local-test-hatched-1')?.netMrInfo?.MushroomConfigId===10010 && m.Player.PlayerData.getItemCntById(4006)===0;
  },null,{timeout:20000});
  assert(serverLog.includes('12032 C2LS_MushroomGachaDraw'), '孵化点击未发送请求');
  // Progress sync arrives before the result animation/panel. Wait for the
  // actual panel, not a fixed delay measured from the server response.
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const p=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
    return u.checkIsOpen(p.UIGetMrPanel);
  },null,{timeout:40000});
  await oldPage.waitForTimeout(7000);
  for(let i=0;i<5;i++) { // Entrance animations can still consume the first click.
    const open=await oldPage.evaluate(async()=>{
      const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
      return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel);
    });
    if(!open) break;
    await oldPage.mouse.click(375,1275);await oldPage.waitForTimeout(2000);
  }
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const p=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
    return !u.checkIsOpen(p.UIGetMrPanel) && window.__testGuide.checkGuideIsFinish(106);
  },null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260); // leave room
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.getTopPanelName()==='UIMainPanel';
  },null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // claim task 10101
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10111;
  },null,{timeout:15000});
  await waitState(async coin=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===coin,beforeThirdRescue.coin,{timeout:15000}); // rescue -3000, task reward +3000
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10101}'),'孵化任务奖励未发送请求');
  // Continue from the real tenth reward into the original port guide.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitGuide(2071);await oldPage.waitForTimeout(5000);await clickMapGuide(2071,'btnExpansionItem',3010);
  await waitGuide(2072);await oldPage.mouse.click(375,910); // repair
  await waitGuide(20721);await clickMapGuide(20721,'btnCleanExpansionOver',3010);
  await waitGuide(2091);await clickMapGuide(2091,'btnPortEntry',null);
  await waitGuide(2092);await oldPage.mouse.click(375,455); // fill all, client auto-departs
  await waitGuide(2093);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10111 && Number(q.curQuest.curProgress)===1;
  },null,{timeout:15000});
  await oldPage.mouse.click(375,455); // returned ship reward
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.getTopPanelName()==='GameRewardNewPanel';
  },null,{timeout:20000});
  for(const op of ['12039 C2LS_ExpandMapTile','12040 C2LS_ExpandMapTileConfirm','11080 C2LS_GetTradeShipInfo','11081 C2LS_SubmitTradeShipOrder','11082 C2LS_StartTradeShip','11083 C2LS_ClaimTradeShipReward']) assert(serverLog.includes(op),`港口步骤未发送 ${op}`);
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200); // close ship reward
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260); // leave port
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // task 10111
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10121,null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10111}'),'港口任务奖励未发送请求');
  // Beach construction is a separate, currently incomplete fixture: finishing
  // the building does not count as completing task 10121's required transport.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await waitGuide(70001);await clickMapGuide(70001,'btnExpansionItem',4010);
  await waitGuide(70002);await oldPage.mouse.click(375,910);
  await waitState(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return m.Player.PlayerData.Prosperity===340 && m.Player.PlayerData.getItemCntById(2001)===11;
  },null,{timeout:15000});
  assert(serverLog.includes('12039 C2LS_ExpandMapTile {\"tileId\":4010'),'沙滩开工请求未发送');
  await oldPage.waitForTimeout(8000);
  // Construction completion is ordinary map play, with no guide mask. Locate
  // the actual registered map target and click it in screen space.
  const beachDone=await oldPage.evaluate(async()=>{
    const g=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
    const n=g.getGuideBtnById('btnCleanExpansionOver',4010);
    const c=(await System.import('chunks:///_virtual/CameraController.ts')).default.instance.getCamera();
    if(!n?.activeInHierarchy)return null;
    const p=c.worldToScreen(n.worldPosition),canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
    return {x:r.left+p.x*r.width/canvas.width,y:r.top+(canvas.height-p.y)*r.height/canvas.height};
  });
  assert(beachDone,'沙滩修复完成目标不可点击');await oldPage.mouse.click(beachDone.x,beachDone.y);
  await waitGuide(6021);await clickMapGuide(6021,'btnBoxEntry',null);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:30000});
  const beach=await oldPage.evaluate(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return {owner:m.Box.curOwnerId,lanes:m.Box.listTrackMine.length,award:m.Box.listTrackMine[3]?.laneConfigId,quest:q.curQuest?.taskId,progress:Number(q.curQuest?.curProgress),prosperity:m.Player.PlayerData.Prosperity};
  });
  assert.deepEqual(beach,{owner:'100001',lanes:6,award:1,quest:10121,progress:0,prosperity:440});
  for(const op of ['12040 C2LS_ExpandMapTileConfirm {\"tileId\":4010','11100 C2LS_GetOtherBeachInfo {\"fromUId\":\"100001\",\"toUId\":\"100001\"','11101 C2LS_TransportBeanInfo']) assert(serverLog.includes(op),`沙滩步骤未发送 ${op}`);
  // The beach helper, deployment and the first carry use the client's own
  // guide buttons; project UI nodes rather than dispatching synthetic events.
  const clickGuideUI=async(name,id=null)=>{
    const pos=await oldPage.evaluate(async({name,id})=>{
      const cc=await System.import('cc');
      const mgr=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
      const node=id==null?mgr.getGuideFirstBtn(name):mgr.getGuideBtnById(name,id);
      if(!node?.activeInHierarchy)return null;
      const camera=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & node.layer));
      if(!camera)return null;
      const p=camera.worldToScreen(node.worldPosition),canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
      return {x:r.left+p.x*r.width/canvas.width,y:r.top+(canvas.height-p.y)*r.height/canvas.height};
    },{name,id});
    assert(pos,`无法定位沙滩引导 ${name}`);await oldPage.mouse.click(pos.x,pos.y);
  };
  await waitGuide(6022);await clickGuideUI('btnBoxNewPlayerMr');
  await waitGuide(6031);await clickGuideUI('btnBoxTrackReward');
  await waitGuide(6032);await clickGuideUI('btnGuideBoxChangeCampNoMr');
  await waitGuide(6033);await clickGuideUI('btnBoxCampCell');
  await waitGuide(6034);await clickGuideUI('btnBoxCampOk');
  await waitGuide(6036);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return q.curQuest?.taskId===10121 && Number(q.curQuest.curProgress)===1 && m.Player.PlayerData.getItemCntById(4007)===3;
  },null,{timeout:20000});
  await clickGuideUI('btnGetReward');await waitGuide(6037);await clickGuideUI('btnBoxWave');
  // The guide marks its group complete before the delayed wave request. Wait
  // for the actual request and its cooldown to appear in client state.
  const waveDeadline=Date.now()+20000;
  while(Date.now()<waveDeadline && !serverLog.includes('11103 C2LS_RefreshBeach')) await oldPage.waitForTimeout(200);
  assert(serverLog.includes('11103 C2LS_RefreshBeach'),'沙滩刷新请求未发送');
  await waitState(async()=>{
    const box=(await System.import('chunks:///_virtual/GameModules.ts')).default.Box;
    return Number(box.refreshTsFree)>Date.now()/1000;
  },null,{timeout:20000});
  for(const op of ['11069 C2LS_GetTaskReward {\"taskId\":2006','11131 C2LS_UpdateDeployedMushroomList','11102 C2LS_ChangeCamp','11104 C2LS_GetTugLaneAward']) assert(serverLog.includes(op),`沙滩搬运步骤未发送 ${op}`);
  await oldPage.waitForTimeout(5000);await oldPage.mouse.click(60,1260); // return to island
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // claim task 10121
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10131,null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10121}'),'沙滩任务奖励未发送请求');
  // Second shipment uses the same original port UI without a hard guide.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200); // 10121 reward
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // focus port
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnPortEntry');
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIPortPanel);
  },null,{timeout:20000});
  await oldPage.waitForTimeout(4000);await oldPage.mouse.click(375,455);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10131 && Number(q.curQuest.curProgress)===2;
  },null,{timeout:20000});
  await oldPage.waitForTimeout(9000);await oldPage.mouse.click(375,455); // returned ship
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='GameRewardNewPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10141,null,{timeout:15000});
  await waitState(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.getItemCntById(4006)===10,null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // focus room
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnIncubationRoom');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='MrEggPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(235,1090);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    return q.curQuest?.taskId===10141 && Number(q.curQuest.curProgress)===1 && !!mr.getMushroom('local-test-hatched-2');
  },null,{timeout:20000});
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel);
  },null,{timeout:40000});
  await oldPage.waitForTimeout(7000);
  for(let i=0;i<5;i++) {
    if(!await oldPage.evaluate(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel))) break;
    await oldPage.mouse.click(375,1275);await oldPage.waitForTimeout(2000);
  }
  await waitState(async()=> !(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel),null,{timeout:15000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10151,null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnIncubationRoom');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='MrEggPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(605,680);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMrEggLvlUpPanel',null,{timeout:15000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(375,1125);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10151 && Number(q.curQuest.curProgress)===2;
  },null,{timeout:15000});
  assert(serverLog.includes('12033 C2LS_MushroomGachaLevelUp'),'蘑菇屋升级请求未发送');
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1265); // close upgrade panel
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260); // exit room
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10161,null,{timeout:15000});
  await waitState(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.getItemCntById(4000)===5,null,{timeout:15000});
  for(const id of [10131,10141,10151]) assert(serverLog.includes(`11069 C2LS_GetTaskReward {\"taskId\":${id}}`),`任务 ${id} 奖励未发送`);
  // Normal (soft-guide) map flow for the second farm. The first tap may
  // dismiss the overlay or finish camera movement; retry real button taps.
  const topPanel=async()=>oldPage.evaluate(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName());
  const clickUntilPanel=async(name,id,panel)=>{
    for(let i=0;i<6 && await topPanel()!==panel;i++) {
      await clickGuideUI(name,id);await oldPage.waitForTimeout(3000);
    }
    assert.equal(await topPanel(),panel,`未能打开 ${panel}`);
  };
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200); // 10151 reward
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // focus second farm
  await oldPage.waitForTimeout(7000);await clickUntilPanel('btnCleanExpansion',2020,'ExpansionConfirmPanel');
  await oldPage.mouse.click(375,915);
  await oldPage.waitForTimeout(3000);
  assert(serverLog.includes('12039 C2LS_ExpandMapTile {\"tileId\":2020'),'农田2开垦请求未发送');
  await oldPage.waitForTimeout(23000);
  await clickGuideUI('btnCleanExpansionOver',2020);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10161 && Number(q.curQuest.curProgress)===1;
  },null,{timeout:20000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10171,null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(7000);await clickUntilPanel('btnBuildFactory',2020,'UIBuildOperationPanel');
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(610,680);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10171 && Number(q.curQuest.curProgress)===1;
  },null,{timeout:15000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10181,null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(7000);await clickUntilPanel('btnBuildFactoryGroupUp',2020,'UIBuildOperationPanel');
  for(const level of [2,3,4]) {
    await oldPage.waitForTimeout(2500);await clickGuideUI('btnBuildGroupUp');
    await waitState(async level=>{
      const b=(await System.import('chunks:///_virtual/BuildFactoryMgr.ts')).BuildMgr;
      const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
      return b.getFactoryById(2020,true)?.BuildingLevel===level && q.curQuest?.taskId===10181 && Number(q.curQuest.curProgress)===level;
    },level,{timeout:15000});
  }
  await oldPage.mouse.click(55,1260);await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10191,null,{timeout:15000});
  for(const id of [10161,10171,10181]) assert(serverLog.includes(`11069 C2LS_GetTaskReward {\"taskId\":${id}}`),`任务 ${id} 奖励未发送`);
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // focus room
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnIncubationRoom');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='MrEggPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(235,1090);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    return q.curQuest?.taskId===10191 && Number(q.curQuest.curProgress)===1 && !!mr.getMushroom('local-test-hatched-3');
  },null,{timeout:20000});
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel);
  },null,{timeout:40000});
  await oldPage.waitForTimeout(7000);
  for(let i=0;i<5;i++) {
    if(!await oldPage.evaluate(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel))) break;
    await oldPage.mouse.click(375,1275);await oldPage.waitForTimeout(2000);
  }
  await waitState(async()=> !(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel),null,{timeout:15000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10201,null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10191}'),'第三次孵化任务奖励未发送');
  // The first beach tutorial refresh supplies the fixed shell fixture. Carry
  // it with the already-deployed helper, then upgrade through the real UI.
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnBoxEntry');
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.BoxLand);
  },null,{timeout:30000});
  await waitState(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Box.listTrackMine[3]?.laneConfigId===2001,null,{timeout:20000});
  await oldPage.waitForTimeout(5000);await oldPage.mouse.click(425,625);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxRewardDetail',null,{timeout:20000});
  await oldPage.waitForTimeout(2500);await oldPage.mouse.click(375,815);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxCamp',null,{timeout:20000});
  await oldPage.waitForTimeout(2500);await oldPage.mouse.click(175,830);await oldPage.waitForTimeout(1500);await oldPage.mouse.click(375,1130);
  await waitState(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return m.Player.PlayerData.getItemCntById(4001)===3;
  },null,{timeout:30000});
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='GameRewardBoxPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(5000);await clickGuideUI('btnGetReward');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:15000});
  await oldPage.waitForTimeout(3000);await clickGuideUI('btnBoxLvlInfo');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLvlInfo',null,{timeout:15000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(375,1100);
  await waitState(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return m.Box.myLvl===2 && q.curQuest?.taskId===10201 && Number(q.curQuest.curProgress)===2;
  },null,{timeout:20000});
  await oldPage.waitForTimeout(10000);await oldPage.mouse.click(375,1280);
  // Level 2 triggers the original one-step visit tutorial. The local service
  // supplies an empty recommendation list rather than fabricated players.
  await waitGuide(6101);await clickGuideUI('btnBoxVisitEnter');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxVisitPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(375,1290);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:20000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(60,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10211,null,{timeout:15000});
  for(const op of ['12015 C2LS_Get_Upgrade_Cost','11105 C2LS_UpgradeBeach','11069 C2LS_GetTaskReward {\"taskId\":10201}']) assert(serverLog.includes(op),`沙滩升级步骤未发送 ${op}`);
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(60,1260); // visit own beach
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:30000});
  for(const expectedDew of [15,20]) {
    await oldPage.waitForTimeout(3000);await clickGuideUI('btnBoxWave');
    await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxWaveConfirm',null,{timeout:15000});
    await oldPage.waitForTimeout(2000);await oldPage.mouse.click(550,850); // refresh card
    await waitState(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Box.listTrackMine[3]?.laneConfigId===11001,null,{timeout:20000});
    await oldPage.waitForTimeout(4000);await oldPage.mouse.click(425,625);
    await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxRewardDetail',null,{timeout:20000});
    await oldPage.waitForTimeout(2000);await oldPage.mouse.click(375,815);
    await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxCamp',null,{timeout:20000});
    await oldPage.waitForTimeout(2000);
    const selected=await oldPage.evaluate(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Box.listCampMrIdEnd.length);
    if(!selected) {await oldPage.mouse.click(175,830);await oldPage.waitForTimeout(1000);}
    await oldPage.mouse.click(375,1130);
    await waitState(async expected=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.getItemCntById(4006)===expected,expectedDew,{timeout:30000});
    await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='GameRewardBoxPanel',null,{timeout:20000});
    await oldPage.waitForTimeout(5000);await clickGuideUI('btnGetReward');
    await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:15000});
  }
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(60,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110); // focus room
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnIncubationRoom');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='MrEggPanel',null,{timeout:20000});
  for(const index of [4,5]) {
    await oldPage.waitForTimeout(3000);await oldPage.mouse.click(235,1090);
    await waitState(async index=> !!(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr.getMushroom(`local-test-hatched-${index}`),index,{timeout:20000});
    await waitState(async()=>{
      const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
      return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel);
    },null,{timeout:40000});
    await oldPage.waitForTimeout(7000);
    for(let i=0;i<5;i++) {
      if(!await oldPage.evaluate(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel))) break;
      await oldPage.mouse.click(375,1275);await oldPage.waitForTimeout(2000);
    }
    await waitState(async()=> !(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel),null,{timeout:15000});
  }
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(605,680);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMrEggLvlUpPanel',null,{timeout:15000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(375,1125);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10211 && Number(q.curQuest.curProgress)===3;
  },null,{timeout:15000});
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1265);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(55,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10221,null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10211}'),'蘑菇屋3级任务奖励未发送');
  await oldPage.waitForTimeout(7000);await oldPage.mouse.click(375,1200);
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await oldPage.waitForTimeout(7000);await clickGuideUI('btnBoxEntry');
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.BoxLand);
  },null,{timeout:30000});
  await oldPage.waitForTimeout(3000);await clickGuideUI('btnBoxWave');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxWaveConfirm',null,{timeout:15000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(550,850);
  await waitState(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Box.listTrackMine[3]?.laneConfigId===11001,null,{timeout:20000});
  await oldPage.waitForTimeout(4000);await oldPage.mouse.click(425,625);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxRewardDetail',null,{timeout:20000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(375,815);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxCamp',null,{timeout:20000});
  await oldPage.waitForTimeout(2000);
  if(!await oldPage.evaluate(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Box.listCampMrIdEnd.length)) {await oldPage.mouse.click(175,830);await oldPage.waitForTimeout(1000);}
  await oldPage.mouse.click(375,1130);
  await waitState(async()=>{
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return q.curQuest?.taskId===10221 && Number(q.curQuest.curProgress)===1;
  },null,{timeout:30000});
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='GameRewardBoxPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(5000);await clickGuideUI('btnGetReward');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:15000});
  await oldPage.waitForTimeout(2000);await oldPage.mouse.click(60,1260);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await oldPage.waitForTimeout(3000);await oldPage.mouse.click(110,1110);
  await waitState(async()=> (await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr.curQuest?.taskId===10231,null,{timeout:15000});
  assert(serverLog.includes('11069 C2LS_GetTaskReward {\"taskId\":10221}'),'后续搬运任务奖励未发送');
  console.log('通过：旧版新档至蘑菇屋升至3级、再次沙滩搬运及领取第二十二条任务奖励；非完整玩法验收。');


} finally {if(browser)await browser.close();child.kill();}
