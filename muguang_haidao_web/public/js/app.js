const canvas = document.querySelector('#canvas');
function resize(){canvas.style.transform = `scale(${document.querySelector('.frame').clientWidth / 750})`;}
window.addEventListener('resize',resize); resize();
const status = document.querySelector('#status'), fill = document.querySelector('#fill'), overlay = document.querySelector('#overlay');
const dialogTitle = document.querySelector('#overlay h1'), action = document.querySelector('#retry');
async function load(){
  overlay.hidden = true; status.textContent = '正在加载基础资源...'; fill.style.width='15%';
  try {
    const res = await fetch('/__cdn__/remote/resources/config.7403d.json', {cache:'no-store'});
    if (!res.ok) throw new Error('远程资源加载失败（HTTP '+res.status+'）');
    await res.json();
    // The 223 scene now runs through an explicit local login/WS bridge. Keep
    // the wording precise: it is a local demo, not the original game server.
    status.textContent = '本地桥接就绪'; fill.style.width='100%';
    dialogTitle.textContent = '本地桥接就绪';
    document.querySelector('#error').textContent='223 场景和本地服务端逻辑已接入；登录、存档与玩法均为本地演示，不代表原版服务端。';
    action.textContent = '进入 223 原包';
    action.onclick = () => { location.href = '/native223/'; };
  } catch(e) {
    status.textContent='资源加载失败';
    dialogTitle.textContent = '加载失败';
    document.querySelector('#error').textContent='远程资源未获取，无法进入游戏。已接入旧版参考镜像，但与 223 不同，不能直接替代。';
    action.textContent = '重试';
    action.onclick = load;
  }
  overlay.hidden=false;
}
action.onclick = load; load();
