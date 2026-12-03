const log=document.querySelector('#log'), send=document.querySelector('#send'); let ws, seq=1, ack=0, code='';
function out(s){log.textContent+=s+'\n';log.scrollTop=log.scrollHeight;}
document.querySelector('#connect').onclick=async()=>{
  if(ws) ws.close(); send.disabled=true; seq=1; ack=0; code=document.querySelector('#code').value.trim();
  try {
    let r=await fetch('/user/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gameId:'671f5853452adbfaef100e20',platform:999,code})});
    let data=await r.json();if(!r.ok)throw Error(data.message||'登录失败');out('HTTP /user/login → 本地测试账号 '+data.data.user.uid);
    let u=new URL('/mushroom/ws/player',location.href);u.protocol=location.protocol==='https:'?'wss:':'ws:';u.search=new URLSearchParams({token:data.data.token,session:'',login_type:'0',bn:'2552',msg_no:'-1',msg_version:'3'});
    ws=new WebSocket(u);ws.binaryType='arraybuffer';ws.onopen=()=>{send.disabled=false;out('WebSocket 已连接');};
    ws.onmessage=e=>{let m=MGHD_PROTO.unpackS2CFrame(e.data);if(m.msgNo>=0 && m.opCode!==20000)ack=m.msgNo;out('← '+m.opCode+' '+m.name+' '+JSON.stringify(m.data));};
    ws.onclose=e=>{send.disabled=true;out('连接关闭 ('+e.code+')');};ws.onerror=()=>out('WebSocket 连接错误');
  } catch(e){out('错误：'+e.message);}
};
send.onclick=()=>{let name=document.querySelector('#request').value,cls=MGHD_PROTO.Client2Server[name]||MGHD_PROTO.common[name];let payload=name==='C2LS_PlayerInfo'?{openId:code,platform:999}:name==='HeartBeatReqInfo'?{clientTime:Date.now()}:{};let m=MGHD_PROTO.packC2SFrame(cls,payload,seq++,ack);ws.send(m.frame);out('→ '+m.opCode+' '+name+' '+JSON.stringify(payload));};
