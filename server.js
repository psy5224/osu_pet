const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, 'public');
const STYLE_REFERENCE = 'D:\\Libraries\\Downloads\\magnific_img1-._SObMbD5Ub8.png';
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp' };

const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^\s*([^#=]+)=(.*)$/);
  if (match && !process.env[match[1].trim()]) process.env[match[1].trim()] = match[2].trim();
}
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 45_000_000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(raw)); } catch { reject(new Error('요청 형식이 올바르지 않아요.')); } });
    req.on('error', reject);
  });
}
function imageBlob(value) {
  const match = value.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!match) throw new Error('지원하지 않는 이미지 형식이에요.');
  return { blob:new Blob([Buffer.from(match[2], 'base64')], { type:match[1] }), ext:match[1].split('/')[1].replace('jpeg','jpg') };
}
async function generate(req, res) {
  if (!process.env.OPENAI_API_KEY) return json(res, 503, { error:'서버에 OPENAI_API_KEY가 설정되지 않았어요.' });
  try {
    const body = await readJson(req);
    const images = body.images, name = body.name || '강아지', personality = body.personality || '밝고 사랑스러워요', scene = body.scene || '꽃이 피어난 숲길', ratio = body.ratio || 'square';
    if (!Array.isArray(images) || images.length < 2 || images.length > 6) return json(res, 400, { error:'강아지 사진을 2장 이상 6장 이하로 넣어주세요.' });
    const form = new FormData();
    images.forEach((value, index) => {
      const file = imageBlob(value);
      form.append('image[]', file.blob, 'dog-' + (index + 1) + '.' + file.ext);
    });
    const stylePath = fs.existsSync(path.join(PUBLIC, 'style-reference.png')) ? path.join(PUBLIC, 'style-reference.png') : STYLE_REFERENCE;
    if (fs.existsSync(stylePath)) form.append('image[]', new Blob([fs.readFileSync(stylePath)], { type:'image/png' }), 'style-reference.png');
    form.append('prompt', 'Create one charming children\'s storybook illustration of the SAME dog shown in input images 1-' + images.length + '. The final input image is STYLE REFERENCE ONLY; never copy its dog identity, colors, markings, or breed. Faithfully preserve the photographed dog recognizable identity: exact coat colors and markings, ear shape, muzzle, eyes, proportions, tail, and distinctive features. Name: ' + name + '. Personality: ' + personality + '. Scene: ' + scene + '. Style: hand-painted picture-book watercolor and colored pencil, soft ink outlines, warm paper texture, rounded expressive shapes, gentle whimsical lighting. One dog only, full body, joyful natural pose, centered with breathing room. No words, watermark, frame, checkerboard, or photorealism.');
    form.append('model', 'gpt-image-2');
    form.append('quality', 'high');
    form.append('size', ratio === 'portrait' ? '1024x1536' : ratio === 'landscape' ? '1536x1024' : '1024x1024');
    form.append('output_format', 'png');
    const apiRes = await fetch('https://api.openai.com/v1/images/edits', { method:'POST', headers:{ Authorization:'Bearer ' + process.env.OPENAI_API_KEY }, body:form });
    const result = await apiRes.json();
    if (!apiRes.ok) throw new Error((result.error && result.error.message) || '이미지를 만들지 못했어요.');
    const b64 = result.data && result.data[0] && result.data[0].b64_json;
    if (!b64) throw new Error('완성 이미지를 받지 못했어요.');
    json(res, 200, { image:'data:image/png;base64,' + b64 });
  } catch (error) {
    console.error(error);
    json(res, 500, { error:error.message || '잠시 후 다시 시도해주세요.' });
  }
}
http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/generate') return generate(req, res);
  if (req.method !== 'GET') return json(res, 405, { error:'허용되지 않은 요청이에요.' });
  const clean = decodeURIComponent(req.url.split('?')[0]);
  if (clean === '/style-reference.png' && fs.existsSync(STYLE_REFERENCE)) {
    res.writeHead(200, { 'Content-Type':'image/png' });
    return fs.createReadStream(STYLE_REFERENCE).pipe(res);
  }
  const target = path.join(PUBLIC, clean === '/' ? 'index.html' : clean);
  if (!target.startsWith(PUBLIC)) return json(res, 403, { error:'접근할 수 없어요.' });
  fs.readFile(target, (error, data) => {
    if (error) return json(res, 404, { error:'페이지를 찾을 수 없어요.' });
    res.writeHead(200, { 'Content-Type':MIME[path.extname(target)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log('몽글이 작업실: http://localhost:' + PORT));
