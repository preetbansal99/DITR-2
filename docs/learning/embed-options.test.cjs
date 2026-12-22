const {test}=require('node:test');
const {strict:assert}=require('node:assert');
const {embedUrl}=require('../../dist/learn/youtube.js');
test('YouTube embed limits related suggestions and preserves normal controls by default',()=>{
 const u=new URL(embedUrl('xVEHxsMiPHw'));
 assert.equal(u.origin,'https://www.youtube-nocookie.com');
 assert.equal(u.searchParams.get('rel'),'0');
 assert.equal(u.searchParams.get('playsinline'),'1');
 assert.equal(u.searchParams.has('controls'),false);
 assert.equal(u.searchParams.has('autoplay'),false);
});
test('minimal player uses supported controls flag and keeps timestamp',()=>{
 const u=new URL(embedUrl('xVEHxsMiPHw',{controls:false,start:19}));
 assert.equal(u.searchParams.get('controls'),'0');
 assert.equal(u.searchParams.get('start'),'19');
 assert.equal(u.searchParams.has('showinfo'),false);
 assert.equal(u.searchParams.has('modestbranding'),false);
 assert.equal(embedUrl('not a video'),null);
});
test('lecture selection mounts the cinematic layer or falls back to unobscured native video',()=>{
 const {readFileSync}=require('node:fs');
 const code=readFileSync(require.resolve('../../dist/learn/free-library.js'),'utf8');
 const page=readFileSync(require.resolve('../../dist/learn/index.html'),'utf8');
 const cinema=readFileSync(require.resolve('../../dist/learn/cinema-player.js'),'utf8');
 const unit=code.slice(code.indexOf('    function show(button'),code.indexOf('    disposers.set(root,close);'));
 assert.match(unit,/DITRCinema\.mount/);
 assert.match(unit,/frame\.src=src;/,'safe native-fallback iframe');
 assert.ok(page.indexOf('./cinema-player.js')>0&&page.indexOf('./cinema-player.js')<page.indexOf('./free-library.js'));
 assert.match(cinema,/controls:false/);
 assert.match(cinema,/listen\(play,'click'/);
 assert.doesNotMatch(cinema,/autoplay\s*:\s*true|autoplay=1|modestbranding|data-repo-crop/);
 assert.doesNotMatch(page,/youtube-controls\.js/);
});
