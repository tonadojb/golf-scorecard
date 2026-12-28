/* 사진 파일 하나를 읽어 { isScorecard, holeCount, pars, players:[{holeScores, confidence, checksumOk}] } 로 돌려준다.
   모든 일이 이 기기 안에서 끝난다 (js/scan-worker.js). */
window.__sjScanLocal = (function(){
  var MAX_SIDE = 2048; // 앱과 같은 크기
  var LIMIT_MS = 60000;
  var nextId = 1;

  function decode(file){
    return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function(){
      throw new Error(t("scanDecodeFail"));
    }).then(function(bmp){
      var k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      var g = c.getContext("2d", { willReadFrequently: true });
      g.imageSmoothingQuality = "high";
      g.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      return g.getImageData(0, 0, c.width, c.height);
    });
  }

  return function(file){
    return decode(file).then(function(img){
      return new Promise(function(resolve, reject){
        var worker = new Worker("js/scan-worker.js?v=20261228a");
        var timer = setTimeout(function(){ finish(reject, new Error(t("scanEngineFail"))); }, LIMIT_MS);
        function finish(fn, value){ clearTimeout(timer); worker.terminate(); fn(value); }
        worker.onmessage = function(e){
          if(e.data.scan) finish(resolve, e.data.scan);
          else { console.error("사진 읽기 실패", e.data.error); finish(reject, new Error(t("scanEngineFail"))); }
        };
        worker.onerror = function(){ finish(reject, new Error(t("scanEngineFail"))); };
        worker.postMessage({ id: nextId++, rgba: img.data.buffer, width: img.width, height: img.height }, [img.data.buffer]);
      });
    });
  };
})();
