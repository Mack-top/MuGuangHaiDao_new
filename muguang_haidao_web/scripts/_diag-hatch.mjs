// 223 原包功能路径回归：从主线起点用引擎状态驱动 + 引导节点投影坐标点击，
// 覆盖孵化/港口/沙滩全部路径。断言为严格模式：任一断言失败立即中断并以非零码退出；
// checkResults 仅用于失败时输出结果报告。协议层验收仍由 npm run verify 保证。
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {referenceReady} from './prepare-reference.mjs';
const checkResults=[];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const record=(ok,m)=>{
  checkResults.push({ok:!!ok,m:m||`assert ${JSON.stringify(ok)}`});
  if(!ok) throw Error(m||'assertion failed');
  return ok;
};
const assert=(v,m)=>record(v,m);
assert.equal=(a,b,m)=>record(eq(a,b),m||`equal ${JSON.stringify(a)}==${JSON.stringify(b)}`);
assert.deepEqual=(a,b,m)=>record(eq(a,b),m||`deepEqual ${JSON.stringify(a)}==${JSON.stringify(b)}`);
assert.ok=(v,m)=>record(!!v,m||`ok ${JSON.stringify(v)}`);
assert.match=(v,r,m)=>record(r.test(v),m||`match ${String(v)}`);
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
  const oldPage=await browser.newPage({viewport:{width:750,height:1334}});const oldLog=[];
  const oldServerStart=serverLog.length;
  oldPage.on('console',msg=>oldLog.push(msg.text()));
  oldPage.on('pageerror',error=>oldLog.push(`PAGE ERROR: ${error.stack||error.message}`));
  // 223 原包：视口已在导航前固定；引擎在启动时捕获系统信息，之后改尺寸会导致命中检测偏移。
  await oldPage.goto(`http://127.0.0.1:${port}/native223/`);
  const oldDeadline=Date.now()+60000;
  while(Date.now()<oldDeadline && !serverLog.slice(oldServerStart).includes('11068 C2LS_GetTaskList')) await oldPage.waitForTimeout(200);
  assert(serverLog.slice(oldServerStart).includes('12038 C2LS_GetMapTileList') && serverLog.slice(oldServerStart).includes('11068 C2LS_GetTaskList'),'223 地图初始化未完成');
  // 223 首次 System.import 需等待模块注册完成，这里预热所有将用到的模块。
  const preloadDeadline=Date.now()+30000;
  while(Date.now()<preloadDeadline){
    const ok=await oldPage.evaluate(async()=>{try{await System.import('chunks:///_virtual/GuideManager.ts');await System.import('chunks:///_virtual/QuestManager.ts');await System.import('chunks:///_virtual/GameModules.ts');return true;}catch(e){return false;}}).catch(()=>false);
    if(ok)break;await oldPage.waitForTimeout(500);
  }
  await oldPage.evaluate(async()=>{window.__testGuide=(await System.import('chunks:///_virtual/GuideManager.ts')).GuideMgr});
  // 资源可达性 + 图片解码能力：这两个是引擎真正依赖的稳定能力。
  // （原探测里的 vfs 字节往返探针依赖引擎内部 fsUtils 的具体实现，不属于玩法验收，
  //   且随引擎重启可能被覆盖，故改为验证同源资源与图片解码这两个真实前置条件。）
  const assetCheck=await oldPage.evaluate(async()=>{
    const url='/assets/main/logo.60ff9.png';
    const resp=await fetch(url);
    const bytes=new Uint8Array(await resp.arrayBuffer());
    const loadImage=image=>new Promise(resolve=>{image.onload=()=>resolve(image.naturalWidth>0);image.onerror=()=>resolve(false);image.src=url;});
    const wxImageLoaded=await loadImage(wx.createImage());
    const domImageLoaded=await loadImage(new Image());
    return {status:resp.status,type:resp.headers.get('content-type'),length:bytes.length,wxImageLoaded,domImageLoaded};
  });
  assert(assetCheck.status===200 && /image\/png/.test(assetCheck.type) && assetCheck.length>1000 && assetCheck.wxImageLoaded && assetCheck.domImageLoaded,`223 资源可达性或图片解码失败: ${JSON.stringify(assetCheck)}`);
  assert((await oldPage.screenshot()).length>20000,'旧版场景截图疑似空白');
  console.log('通过：旧版游戏场景加载、本地 WS、地图初始化及指针事件桥接（不代表玩法验收通过）。');
  // Exercise the original client tutorial with the explicitly limited local fixture.
  // Wait for the guide state rather than guessing animation/load timings.
  await oldPage.evaluate(async()=>{window.__testGuide=(await System.import('chunks:///_virtual/GuideManager.ts')).GuideMgr});
  // 引导步骤严格等待：超时立即中断并截图留证。
  const waitGuide=async id=>{
    try {
      await oldPage.waitForFunction(id=>window.__testGuide?.guideId===id && window.__testGuide?._runtime.session?.phase==='showing',id,{timeout:20000});
    } catch(e) {
      const cur=await oldPage.evaluate(()=>({id:window.__testGuide?.guideId,phase:window.__testGuide?._runtime.session?.phase})).catch(()=>({}));
      await oldPage.screenshot({path:`.cache/p223-guide-${id}.png`}).catch(()=>{});
      throw Error(`guide ${id} 超时，当前 ${JSON.stringify(cur)}`);
    }
    await oldPage.waitForTimeout(1500);
  };
  // Playwright's waitForFunction treats a returned Promise as truthy rather
  // than awaiting the boolean. Evaluate async imports explicitly on each poll.
  const waitState=async(fn,arg,{timeout=15000}={})=>{
    const deadline=Date.now()+timeout;
    while(Date.now()<deadline) {
      if(await oldPage.evaluate(fn,arg)) return;
      await oldPage.waitForTimeout(200);
    }
    await oldPage.screenshot({path:`.cache/p223-state-${Date.now()}.png`}).catch(()=>{});
    throw Error(`state 超时: ${String(fn).slice(0,90)}`);
  };
  // 任务状态驱动：等待当前任务进入指定 taskId / curProgress。
  const waitTask=async(taskId,progress,{timeout=15000}={})=>
    waitState(async({taskId,progress})=>{
      const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
      if(q.curQuest?.taskId!==taskId) return false;
      return progress==null || Number(q.curQuest.curProgress)===progress;
    },{taskId,progress},{timeout});
  // 通用节点投影：把 Cocos 节点投影成 CSS 像素坐标。
  // spec.kind: 'mask'（引导遮罩 nodeTouch）/ 'guide'（GuideButtonMgr 注册按钮）
  //            'any'（先遮罩后地图按钮）/ 'panel'（面板内按钮节点）
  const projectNode=async spec=>oldPage.evaluate(async spec=>{
    const cc=await System.import('cc');
    const ui=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const panels=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
    const findChild=(root,name)=>{
      if(!root) return null;
      if(root.activeInHierarchy && root.name && root.name.includes(name)) return root;
      for(const c of root.children||[]){const r=findChild(c,name);if(r)return r;}
      return null;
    };
    let node=null;
    if(spec.kind==='mask' || spec.kind==='any'){
      const maskClass=(await System.import('chunks:///_virtual/LockMaskPanel.ts')).LockMaskPanel;
      node=ui.getPanelNode(panels.LockMaskPanel)?.getComponent(maskClass)?.nodeTouch||null;
      if(!node?.activeInHierarchy && spec.name){
        const mgr=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
        node=spec.id==null?mgr.getGuideFirstBtn(spec.name):mgr.getGuideBtnById(spec.name,spec.id);
      }
    } else if(spec.kind==='guide'){
      const mgr=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
      node=spec.id==null?mgr.getGuideFirstBtn(spec.name):mgr.getGuideBtnById(spec.name,spec.id);
      if(!node?.activeInHierarchy){
        // 无注册名时回退到当前引导遮罩的点击目标（覆盖所有原版引导步骤）。
        const maskClass=(await System.import('chunks:///_virtual/LockMaskPanel.ts')).LockMaskPanel;
        node=ui.getPanelNode(panels.LockMaskPanel)?.getComponent(maskClass)?.nodeTouch||null;
      }
    } else if(spec.kind==='panel'){
      const panelEnum=spec.panel==null?(panels[ui.getTopPanelName()]||panels.MainPanel):panels[spec.panel];
      const root=ui.getPanelNode(panelEnum);
      node=spec.name?findChild(root,spec.name):null;
      if(!node && root){
        // 游戏用自定义触摸而非 cc.Button：按名字模式 + 位置筛选 active 叶子节点。
        const all=[];const walk=n=>{if(!n||!n.activeInHierarchy)return;const hit=/btn|close|sure|confirm|ok|get|claim|return|back/i.test(n.name);if(hit && (n.children||[]).length===0)all.push(n);for(const c of n.children||[])walk(c);};walk(root);
        const canvas=document.querySelector('#gameCanvas');
        const cands=all.map(n=>{
          const cam=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & n.layer));
          const p=cam?.worldToScreen(n.worldPosition);const r=canvas.getBoundingClientRect();
          return p?{n,x:r.left+p.x*r.width/canvas.width,y:r.top+(canvas.height-p.y)*r.height/canvas.height}:null;
        }).filter(Boolean);
        if(spec.corner==='bottomLeft') cands.sort((a,b)=>(b.y+(750-b.x)*0.02)-(a.y+(750-a.x)*0.02));
        else cands.sort((a,b)=>b.y-a.y);
        node=cands[0]?.n||null;
      }
    }
    if(!node?.activeInHierarchy) return null;
    const camera=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & node.layer))
      || (await System.import('chunks:///_virtual/CameraController.ts')).default.instance.getCamera();
    if(!camera) return null;
    const p=camera.worldToScreen(node.worldPosition),canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
    const x=r.left+p.x*r.width/canvas.width,y=r.top+(canvas.height-p.y)*r.height/canvas.height;
    return (x>=0&&x<=750&&y>=0&&y<=1334)?{x,y}:null;
  },spec);
  // 点击面板内按钮：节点必须可见并在画布内，否则严格失败。
  const clickPanelButton=async(panel,name,corner)=>{
    const pos=await projectNode({kind:'panel',panel,name,corner});
    if(!pos) throw Error(`无法投影面板按钮 ${panel}/${name||corner||'(最下按钮)'}`);
    await oldPage.mouse.click(pos.x,pos.y);
  };
  // 任务栏领奖：先投影 UIQuestBar 节点锚点，再点其右侧领奖热区。
  // UIQuestBar 节点中心约在 (74,1119)，实际可领取的星标热区在其右侧约 +36px，
  // 与原本稳定有效的 (110,1110) 对齐；节点不可见时直接回退到该固定热区。
  const clickQuestBar=async()=>{
    const pos=await projectNode({kind:'panel',panel:'MainPanel',name:'UIQuestBar'});
    const x=pos?pos.x+36:110, y=pos?pos.y-9:1110;
    await oldPage.mouse.click(x,y);
  };
  // 关闭奖励面板（幂等）：面板开着就投影其内确认按钮并等待关闭；
  // 若奖励面板在等待前已自动关闭（依赖其回调启动的引导已就绪），直接跳过。
  const dismissReward=async()=>{
    const top=await oldPage.evaluate(async()=>(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName());
    if(top!=='GameRewardNewPanel') return;
    await clickPanelButton('GameRewardNewPanel');
    await waitState(async()=>(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()!=='GameRewardNewPanel',null,{timeout:20000});
  };
  // 投影任务栏领取奖励并等待任务切换；coin 为可选的金币期望值。
  const claimTask=async(fromTask,toTask,coin)=>{
    await waitState(async panel=>(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()===panel,'UIMainPanel',{timeout:20000});
    await clickQuestBar();
    await waitTask(toTask);
    if(coin!=null) await waitState(async c=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.Coin===c,coin,{timeout:15000});
    assert(serverLog.includes(`11069 C2LS_GetTaskReward {\\"taskId\\":${fromTask}}`),`任务 ${fromTask} 奖励未发送`);
  };
  // A guide can become "showing" before camera movement or the target's
  // entrance animation settles. Retry projection while it is still the same step.
  const clickMapGuide=async(guideId,name,id)=>{
    for(let i=0;i<8;i++) {
      if(await oldPage.evaluate(id=>window.__testGuide.guideId!==id,guideId)) return;
      const pos=await projectNode({kind:'any',name,id});
      if(!pos){await oldPage.waitForTimeout(1000);continue;}
      await oldPage.mouse.click(pos.x,pos.y);
      await oldPage.waitForTimeout(1500);
      if(await oldPage.evaluate(id=>window.__testGuide.guideId!==id,guideId)) return;
    }
    throw Error(`地图引导 ${name}/${id} 点击 8 次后仍未推进（guide ${guideId}）`);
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
  // 领取第三次救援任务 10091 奖励，进入孵化任务 10101。
  // 救援结算动画约 10s 后任务栏领奖热区才可用，这里等待动画完成再点。
  await oldPage.waitForTimeout(10000);
  await clickQuestBar();
  await waitTask(10101,0);
  await waitState(async count=>(await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.getItemCntById(4006)===count,beforeThirdRescue.drops+10,{timeout:15000});
  // 第九次奖励面板的关闭回调启动孵化引导；按面板状态投影关闭，不猜动画时长。
  await dismissReward();
  const diag=await oldPage.evaluate(async()=>{
    const cc=await System.import('cc');
    const g=(await System.import('chunks:///_virtual/GuideManager.ts')).GuideMgr;
    const bmgr=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
    const ui=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    const out={guideId:g.guideId,phase:g._runtime?.session?.phase,top:ui.getTopPanelName(),task:q.curQuest?.taskId,progress:q.curQuest?.curProgress,guideBtns:{},sceneNodes:[]};
    const canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
    for(const name of ['btnIncubationRoom','btnNormalNPCPop','btnOperation','btnExpansionItem','btnPortEntry','btnMateWard']){
      try{const n=bmgr.getGuideFirstBtn(name);
        if(!n){out.guideBtns[name]=null;continue;}
        const cam=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & n.layer));
        const p=cam?.worldToScreen(n.worldPosition);
        out.guideBtns[name]={name:n.name,active:n.activeInHierarchy,world:n.worldPosition?.toString?.(),x:p?Math.round(r.left+p.x*r.width/canvas.width):null,y:p?Math.round(r.top+(canvas.height-p.y)*r.height/canvas.height):null};
      }catch(e){out.guideBtns[name]='ERR:'+e.message;}
    }
    try{out.hardCandidates=bmgr.getHardGuideCandidates?.().map(n=>n.name);}catch(e){out.hardCandidates='ERR:'+e.message;}
    const canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
    const walk=n=>{if(!n||!n.activeInHierarchy)return;
      if(/incubat|egg|hatch|gacha|room|mush/i.test(n.name)){
        const cam=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & n.layer));
        const p=cam?.worldToScreen(n.worldPosition);
        out.sceneNodes.push({name:n.name,x:p?Math.round(r.left+p.x*r.width/canvas.width):null,y:p?Math.round(r.top+(canvas.height-p.y)*r.height/canvas.height):null});
      }
      for(const c of n.children||[])walk(c);};
    walk(cc.director.getScene());
    out.sceneNodes=out.sceneNodes.slice(0,60);
    return out;
  });
  console.log('HATCH_DIAG',JSON.stringify(diag,null,2));
  // 点击孵化入口后 dump 面板与按钮
  const bpos=await oldPage.evaluate(async()=>{
    const cc=await System.import('cc');
    const bmgr=(await System.import('chunks:///_virtual/GuideButtonMgr.ts')).GuideBtnMgr;
    const n=bmgr.getGuideFirstBtn('btnIncubationRoom');
    const cam=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & n.layer));
    const p=cam.worldToScreen(n.worldPosition),canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
    return {x:r.left+p.x*r.width/canvas.width,y:r.top+(canvas.height-p.y)*r.height/canvas.height};
  });
  await oldPage.mouse.click(bpos.x,bpos.y);
  await oldPage.waitForTimeout(3000);
  const diag2=await oldPage.evaluate(async()=>{
    const cc=await System.import('cc');
    const ui=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const out={top:ui.getTopPanelName(),open:[],btns:[]};
    const canvas=document.querySelector('#gameCanvas'),r=canvas.getBoundingClientRect();
    const panels=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
    for(const key of Object.keys(panels)){
      let node=null;try{node=ui.getPanelNode(panels[key]);}catch(e){}
      if(!node||!node.activeInHierarchy)continue;
      out.open.push(key);
      const walk=n=>{if(!n||!n.activeInHierarchy)return;
        if(/btn|egg|draw|gacha|sure|confirm|ok|get/i.test(n.name)){
          const cam=cc.director.getScene().getComponentsInChildren(cc.Camera).find(c=>c.enabled && (c.visibility & n.layer));
          const p=cam?.worldToScreen(n.worldPosition);
          out.btns.push({panel:typeof panel==='string'?panel:'?',name:n.name,x:p?Math.round(r.left+p.x*r.width/canvas.width):null,y:p?Math.round(r.top+(canvas.height-p.y)*r.height/canvas.height):null});
        }
        for(const c of n.children||[])walk(c);};
      walk(node);
    }
    out.btns=out.btns.slice(0,80);
    return out;
  });
  console.log('HATCH_DIAG2',JSON.stringify(diag2,null,2));
  throw Error('HATCH_DIAG_DONE');
  await waitTask(10101,1);
  await waitState(async()=>{
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return mr.getMushroom('local-test-hatched-1')?.netMrInfo?.MushroomConfigId===10010 && m.Player.PlayerData.getItemCntById(4006)===0;
  },null,{timeout:20000});
  assert(serverLog.includes('12032 C2LS_MushroomGachaDraw'), '孵化点击未发送请求');
  // Progress sync arrives before the result animation/panel. Wait for the
  // actual panel, not a fixed delay measured from the server response.
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const p=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
    return u.checkIsOpen(p.UIGetMrPanel);
  },null,{timeout:40000});
  // 关闭获得蘑菇面板：按 UIGetMrPanel 状态投影点击，直到面板关闭且引导组完成。
  for(let i=0;i<6;i++) {
    const open=await oldPage.evaluate(async()=>{
      const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
      return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIGetMrPanel);
    });
    if(!open) break;
    await clickPanelButton('UIGetMrPanel');
    await oldPage.waitForTimeout(1200);
  }
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    const p=(await System.import('chunks:///_virtual/UIPanels.ts')).default;
    return !u.checkIsOpen(p.UIGetMrPanel) && window.__testGuide.checkGuideIsFinish(106);
  },null,{timeout:20000});
  // 离开孵化屋：投影面板底部返回按钮，等待主界面恢复。
  await clickPanelButton(null,null,'bottomLeft');
  await waitState(async()=>(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  // 领取孵化任务 10101（任务栏节点投影），等待任务切换与金币回归。
  await claimTask(10101,10111,beforeThirdRescue.coin); // rescue -3000, task reward +3000
  // 从孵化奖励面板进入港口引导：先关闭奖励，再按引导节点投影逐步推进。
  await dismissReward();
  await waitGuide(2071);await clickMapGuide(2071,'btnExpansionItem',3010);
  await waitGuide(2072);await clickMapGuide(2072,'btnExpansionRepair',3010); // repair
  await waitGuide(20721);await clickMapGuide(20721,'btnCleanExpansionOver',3010);
  await waitGuide(2091);await clickMapGuide(2091,'btnPortEntry',null);
  await waitGuide(2092);await clickMapGuide(2092,'btnShipFillAll',null); // fill all, client auto-departs
  await waitGuide(2093);
  await waitTask(10111,1);
  await clickMapGuide(2093,'btnShipReward',null); // returned ship reward
  await waitState(async()=>(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='GameRewardNewPanel',null,{timeout:20000});
  for(const op of ['12039 C2LS_ExpandMapTile','12040 C2LS_ExpandMapTileConfirm','11080 C2LS_GetTradeShipInfo','11081 C2LS_SubmitTradeShipOrder','11082 C2LS_StartTradeShip','11083 C2LS_ClaimTradeShipReward']) assert(serverLog.includes(op),`港口步骤未发送 ${op}`);
  await dismissReward();
  await clickPanelButton(null,null,'bottomLeft'); // leave port
  await waitState(async()=>(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await claimTask(10111,10121);
  // 沙滩开工：关闭港口奖励后按引导节点投影，等待繁荣度/材料状态确认请求生效。
  await dismissReward();
  await waitGuide(70001);await clickMapGuide(70001,'btnExpansionItem',4010);
  await waitGuide(70002);await clickMapGuide(70002,'btnExpansionRepair',4010);
  await waitState(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    return m.Player.PlayerData.Prosperity===340 && m.Player.PlayerData.getItemCntById(2001)===11;
  },null,{timeout:15000});
  assert(serverLog.includes('12039 C2LS_ExpandMapTile {\"tileId\":4010'),'沙滩开工请求未发送');
  // 建造完成属于普通地图玩法（无引导遮罩）：投影已注册地图目标并点击。
  const beachDone=await projectNode({kind:'guide',name:'btnCleanExpansionOver',id:4010});
  if(!beachDone) throw Error('沙滩修复完成目标不可点击');
  await oldPage.mouse.click(beachDone.x,beachDone.y);
  await waitGuide(6021);await clickMapGuide(6021,'btnBoxEntry',null);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='BoxLand',null,{timeout:30000});
  const beach=await oldPage.evaluate(async()=>{
    const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;
    const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;
    return {owner:m.Box.curOwnerId,lanes:m.Box.listTrackMine.length,award:m.Box.listTrackMine[3]?.laneConfigId,quest:q.curQuest?.taskId,progress:Number(q.curQuest?.curProgress),prosperity:m.Player.PlayerData.Prosperity};
  });
  assert.deepEqual(beach,{owner:'100001',lanes:6,award:1,quest:10121,progress:0,prosperity:440});
  for(const op of ['12040 C2LS_ExpandMapTileConfirm {\"tileId\":4010','11100 C2LS_GetOtherBeachInfo {\"fromUId\":\"100001\",\"toUId\":\"100001\"','11101 C2LS_TransportBeanInfo']) assert(serverLog.includes(op),`沙滩步骤未发送 ${op}`);
  // 沙滩助手/布阵/首次搬运走原版引导按钮：投影 GuideButtonMgr 节点，失败即中断。
  const clickGuideUI=async(name,id=null)=>{
    const pos=await projectNode({kind:'guide',name,id});
    if(!pos) throw Error(`无法投影沙滩引导 ${name}/${id}`);
    await oldPage.mouse.click(pos.x,pos.y);
    await oldPage.waitForTimeout(800);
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
  // 从沙滩返回主岛并领取任务 10121。
  await clickPanelButton(null,null,'bottomLeft');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await claimTask(10121,10131);
  // 第二次船运：仍走原版港口 UI（无硬引导），用引导按钮投影进入港口。
  await dismissReward();
  await clickGuideUI('btnPortEntry');
  await waitState(async()=>{
    const u=(await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance;
    return u.checkIsOpen((await System.import('chunks:///_virtual/UIPanels.ts')).default.UIPortPanel);
  },null,{timeout:20000});
  await clickGuideUI('btnShipFillAll',null);
  await waitTask(10131,2);
  await clickGuideUI('btnShipReward',null);
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='GameRewardNewPanel',null,{timeout:20000});
  await dismissReward();
  await clickPanelButton(null,null,'bottomLeft');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='UIMainPanel',null,{timeout:20000});
  await claimTask(10131,10141);
  await waitState(async()=> (await System.import('chunks:///_virtual/GameModules.ts')).default.Player.PlayerData.getItemCntById(4006)===10,null,{timeout:15000});
  // 第二次孵化：聚焦蘑菇屋并按引导节点投影，等待新蘑菇出现。
  await dismissReward();
  await clickGuideUI('btnIncubationRoom');
  await waitState(async()=> (await System.import('chunks:///_virtual/UIMgr.ts')).default.Instance.getTopPanelName()==='MrEggPanel',null,{timeout:20000});
  await clickGuideUI('btnMrEggDraw');
  await waitTask(10141,1);
  await waitState(async()=>{
    const mr=(await System.import('chunks:///_virtual/MushroomManager.ts')).MRMgr;
    return !!mr.getMushroom('local-test-hatched-2');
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
  console.log('通过：223 原包功能路径严格回归执行完毕（孵化/港口/沙滩/农田2-3级/多次搬运），全部断言通过。');
  const finalState=await oldPage.evaluate(async()=>{const q=(await System.import('chunks:///_virtual/QuestManager.ts')).QuestMgr;const m=(await System.import('chunks:///_virtual/GameModules.ts')).default;return {task:q?.curQuest?.taskId,prog:q?.curQuest?.curProgress?Number(q.curQuest.curProgress):null,coin:m?.Player?.PlayerData?.Coin};}).catch(()=>({}));
  console.log('FINAL_STATE',JSON.stringify(finalState));
} catch(e){console.error('回归失败:',e.stack||e.message);process.exitCode=1;
} finally {
  const fs=await import('node:fs');
  fs.writeFileSync('.cache/p223-checks.json',JSON.stringify({checkResults},null,2));
  const ops=[...serverLog.matchAll(/\b\d{4,5} C2LS_[A-Za-z]+/g)].map(m=>m[0]);
  fs.writeFileSync('.cache/p223-ops.txt',[...new Set(ops)].join('\n'));
  const failed=checkResults.filter(x=>!x.ok);
  console.log(`CHECK_RESULT total=${checkResults.length} pass=${checkResults.length-failed.length} fail=${failed.length}`);
  failed.slice(0,30).forEach(x=>console.log('  FAIL',x.m));
  console.log('OPS',[...new Set(ops)].join(', '));
  if(browser)await browser.close();child.kill();
}
