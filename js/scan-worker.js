/* 스코어카드 사진을 브라우저 안에서 읽는다. 앱과 같은 golf-core(Rust)를 WebAssembly 로 돌리며,
   사진도 결과도 밖으로 보내지 않는다. golf_web.wasm 만드는 법은 WEB_REOPEN.md 참고. */
var ready = fetch("golf_web.wasm?v=20261228a").then(function(res){
  if(!res.ok) throw new Error("wasm " + res.status);
  return res.arrayBuffer();
}).then(function(bytes){ return WebAssembly.instantiate(bytes, {}); })
  .then(function(m){ return m.instance.exports; });
ready.catch(function(){ /* 아래 onmessage 에서 알린다 */ });

onmessage = function(e){
  var job = e.data;
  ready.then(function(core){
    var rgba = new Uint8Array(job.rgba);
    var at = core.input_buffer(rgba.length);
    new Uint8Array(core.memory.buffer, at, rgba.length).set(rgba);
    var size = core.analyze(job.width, job.height);
    if(!size) throw new Error("empty");
    var text = new TextDecoder().decode(new Uint8Array(core.memory.buffer, core.output_ptr(), size));
    postMessage({ id: job.id, scan: JSON.parse(text) });
  }).catch(function(err){ postMessage({ id: job.id, error: String(err && err.message || err) }); });
};
