const filesInput=document.querySelector('#files'),dropzone=document.querySelector('#dropzone'),previews=document.querySelector('#previews'),hint=document.querySelector('#photoHint'),make=document.querySelector('#make'),toast=document.querySelector('#toast');
let photos=[],ratio='square';
const say=message=>{toast.textContent=message;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),2600)};
function update(){
 previews.innerHTML='';
 photos.forEach((photo,index)=>{const el=document.createElement('div');el.className='thumb';el.innerHTML='<img src="'+photo.data+'" alt="강아지 사진 '+(index+1)+'"><button aria-label="사진 삭제">×</button>';el.querySelector('button').onclick=()=>{photos.splice(index,1);update()};previews.append(el)});
 const needed=Math.max(0,2-photos.length);hint.textContent=needed?'사진이 '+needed+'장 더 필요해요':photos.length+'장의 사진이 준비됐어요 ✦';hint.classList.toggle('ready',!needed);make.disabled=photos.length<2;
}
function compress(file){return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const scale=Math.min(1,1800/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/jpeg',.9))};img.onerror=reject;img.src=url})}
async function addFiles(list){const incoming=[...list].filter(file=>file.type.startsWith('image/'));if(photos.length+incoming.length>6)return say('사진은 최대 6장까지 넣을 수 있어요.');for(const file of incoming){if(file.size>8*1024*1024){say(file.name+': 8MB 이하 사진을 골라주세요.');continue}try{photos.push({data:await compress(file)})}catch{say('사진을 읽지 못했어요.')}}update()}
filesInput.onchange=e=>{addFiles(e.target.files);e.target.value=''};
['dragenter','dragover'].forEach(type=>dropzone.addEventListener(type,e=>{e.preventDefault();dropzone.classList.add('drag')}));
['dragleave','drop'].forEach(type=>dropzone.addEventListener(type,e=>{e.preventDefault();dropzone.classList.remove('drag')}));
dropzone.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
document.querySelectorAll('.ratio button').forEach(button=>button.onclick=()=>{document.querySelector('.ratio .active').classList.remove('active');button.classList.add('active');ratio=button.dataset.ratio});
const panel=document.querySelector('#resultPanel'),placeholder=panel.querySelector('.result-placeholder'),loading=panel.querySelector('.loading'),completed=panel.querySelector('.completed'),loadingText=document.querySelector('#loadingText');let timer;
async function generate(){
 make.disabled=true;placeholder.hidden=true;completed.hidden=true;loading.hidden=false;
 const messages=['사진 속 특징을 살펴보는 중...','털빛과 표정을 스케치하는 중...','따뜻한 색을 한 겹씩 칠하는 중...','마지막 반짝임을 더하는 중...'];let i=0;timer=setInterval(()=>loadingText.textContent=messages[++i%messages.length],4000);
 if(innerWidth<850)panel.scrollIntoView({behavior:'smooth'});
 try{const response=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({images:photos.map(x=>x.data),name:document.querySelector('#name').value,personality:document.querySelector('#personality').value,scene:document.querySelector('#scene').value,ratio})});const data=await response.json();if(!response.ok)throw new Error(data.error);document.querySelector('#result').src=data.image;document.querySelector('#download').href=data.image;loading.hidden=true;completed.hidden=false}
 catch(error){loading.hidden=true;placeholder.hidden=false;say(error.message||'그림을 만들지 못했어요.')}
 finally{clearInterval(timer);make.disabled=photos.length<2}
}
make.onclick=generate;document.querySelector('#retry').onclick=generate;update();
