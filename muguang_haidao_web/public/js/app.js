const canvas = document.querySelector('#canvas');
function resize(){canvas.style.transform = `scale(${document.querySelector('.frame').clientWidth / 750})`;}
window.addEventListener('resize',resize); resize();
const status = document.querySelector('#status'), fill = document.querySelector('#fill'), overlay = document.querySelector('#overlay');
async function load(){
  overlay.hidden = true; status.textContent = '正在加载基础资源...'; fill.style.width='15%';
  try {
    const res = await fetch('/__cdn__/remote/resources/config.7403d.json', {cache:'no-store'});
    if (!res.ok) throw new Error('远程资源加载失败（HTTP '+res.status+'）');
    await res.json();
    // The remote bundle alone does not supply a browser Cocos runtime or game server.
    status.textContent = '资源检查完成'; fill.style.width='30%';
    document.querySelector('#error').textContent='远程资源入口可访问，但原版游戏场景和服务端逻辑尚未接入。';
  } catch(e) {
    status.textContent='资源加载失败';
    document.querySelector('#error').textContent='远程资源未获取，无法进入游戏。已接入旧版参考镜像，但与 223 不同，不能直接替代。';
  }
  overlay.hidden=false;
}
document.querySelector('#retry').addEventListener('click',load); load();
