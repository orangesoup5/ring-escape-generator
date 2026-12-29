      // Recording / Export logic
      let mediaRecorder = null;
      let recordedChunks = [];
      let recStartMs = 0;
      let recVideoTrack = null;
      let recFrameInterval = 0;
      let recFrameAcc = 0;
      let recEffectiveFps = 60;
      let chosenMime = "";
      let chosenExt = "webm";
      let lastBlob = null;
      let lastBlobUrl = null;
      let lastFilename = "";

      function detectBestMime(prefFormat = config.exportFormat) {
        if (!window.MediaRecorder) return { mime: "", ext: "webm" };
        const mp4Candidates = [
          // Prefer High / Main Profile Level 4.2 over Baseline 3.0 (much smaller & crisper!)
          { mime: "video/mp4;codecs=avc1.64002a,mp4a.40.2", ext: "mp4" },
          { mime: "video/mp4;codecs=avc1.4d002a,mp4a.40.2", ext: "mp4" },
          { mime: "video/mp4;codecs=avc1.42e02a,mp4a.40.2", ext: "mp4" },
          { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
          { mime: "video/mp4;codecs=avc1,mp4a.40.2", ext: "mp4" },
          { mime: "video/mp4", ext: "mp4" },
        ];
        const webmCandidates = [
          { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
          { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
          { mime: "video/webm", ext: "webm" },
        ];
        const candidates = prefFormat === "webm"
          ? [...webmCandidates, ...mp4Candidates]
          : [...mp4Candidates, ...webmCandidates];
        for (const c of candidates) {
          try {
            if (MediaRecorder.isTypeSupported(c.mime)) return c;
          } catch (_) {}
        }
        return { mime: "", ext: "webm" };
      }

      // WebCodecs high-efficiency H.264 encoder state (v5.0)
      let wcEncoder = null;
      let wcChunks = [];
      let wcAvcCBytes = null;
      let wcFrameCount = 0;
      let wcAudioRecorder = null;
      let wcAudioChunks = [];
      let wcActive = false;
      let wcCodecUsed = "";
      let wcFinalizing = false;

      function updateExportFormatUI() {
        const det = detectBestMime(config.exportFormat);
        chosenMime = det.mime;
        chosenExt = det.ext;
        const fpsHint = config.mobileCompatRec ? Math.min(60, config.exportFps) : config.exportFps;
        const wcTag = (config.exportFormat === "mp4" && config.useWebCodecs && typeof window.VideoEncoder === "function")
          ? " · 高压缩"
          : "";
        metricFormat.textContent = window.MediaRecorder
          ? `导出：.${chosenExt.toUpperCase()} (${fpsHint}fps${wcTag})`
          : "浏览器不支持录屏 API";
      }

      updateExportFormatUI();

      function isRecording() {
        return wcActive || !!(mediaRecorder && mediaRecorder.state === "recording");
      }

      function computeVideoBitrate(recFps = config.exportFps) {
        const baseMap = {
          ultra_slim: 2_600_000,
          smart_hd: 4_600_000,
          balanced: 7_800_000,
          high: 13_500_000,
          ultra: 22_000_000,
        };
        const base = baseMap[config.exportQuality] || 4_600_000;
        const areaScale = Math.max(0.62, Math.min(1.5, Math.sqrt((canvas.width * canvas.height) / (1080 * 1080))));
        const fpsScale = Math.pow(Math.max(30, recFps) / 60, 0.4);
        return Math.max(1_800_000, Math.min(35_000_000, Math.round(base * areaScale * fpsScale)));
      }

      function emitRecordingFrame() {
        if (wcActive && wcEncoder && wcEncoder.state === "configured") {
          if (wcEncoder.encodeQueueSize > 8) return;
          try {
            const tsUs = Math.round((wcFrameCount * 1_000_000) / recEffectiveFps);
            const durUs = Math.round(1_000_000 / recEffectiveFps);
            const vf = new VideoFrame(canvas, { timestamp: tsUs, duration: durUs });
            const keyFrame = (wcFrameCount % (recEffectiveFps * 2)) === 0;
            wcEncoder.encode(vf, { keyFrame });
            vf.close();
            wcFrameCount++;
          } catch (_) {}
          return;
        }
        if (recVideoTrack) {
          try { recVideoTrack.requestFrame(); } catch (_) {}
        }
      }

      function finalizeExportModal(blob, finalMime, ext, durMs, statusNote) {
        lastBlob = blob;
        if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl);
        lastBlobUrl = URL.createObjectURL(lastBlob);

        const stamp = new Date().toISOString().replace(/[:T-]/g, "").slice(2, 14);
        lastFilename = `ring-escape-${stamp}.${ext}`;
        const durSec = Math.max(0.1, durMs / 1000);
        const dur = durSec.toFixed(1);
        const mb = (lastBlob.size / (1024 * 1024)).toFixed(2);
        const avgMbps = ((lastBlob.size * 8) / (durSec * 1_000_000)).toFixed(1);
        const bloatWarn = (ext === "mp4" && Number(avgMbps) > 28)
          ? `<br><span style="color:#b91c1c;">⚠ 当前编码码率偏高（${avgMbps} Mbps），建议勾选「智能高压缩直出标准 MP4」或选择「智能高清省流 / 极小秒传」。</span>`
          : "";

        el("exportPreview").src = lastBlobUrl;
        el("exportMeta").innerHTML =
          `<strong>文件名：</strong>${lastFilename}<br>` +
          `<strong>规格：</strong>${canvas.width}×${canvas.height} · ${recEffectiveFps}fps${statusNote}<br>` +
          `<strong>格式：</strong>${finalMime}<br>` +
          `<strong>体积 / 时长 / 码率：</strong>${mb} MB · 约 ${dur} 秒 · ${avgMbps} Mbps${bloatWarn}`;

        const shareBtn = el("btnShareVideo");
        let canShare = false;
        try {
          const f = new File([lastBlob], lastFilename, { type: finalMime });
          canShare = !!(navigator.canShare && navigator.canShare({ files: [f] }));
        } catch (_) {}
        shareBtn.style.display = canShare ? "inline-flex" : "none";

        recVideoTrack = null;
        recFrameInterval = 0;
        recFrameAcc = 0;

        el("exportModal").classList.add("open");
        recOverlay.classList.remove("show");
        setRecordingLocks(false);
        updateStatusUI();
        triggerDownload();
      }

      async function tryStartWebCodecsRecorder(targetBps) {
        if (config.exportFormat !== "mp4" || !config.useWebCodecs) return false;
        if (typeof window.VideoEncoder !== "function" || typeof window.VideoFrame !== "function") return false;
        const w = canvas.width & ~1;
        const h = canvas.height & ~1;
        if (w < 64 || h < 64) return false;
        const codecCandidates = [
          { codec: "avc1.64002a", latencyMode: "quality" },
          { codec: "avc1.64002a", latencyMode: "realtime" },
          { codec: "avc1.4d002a", latencyMode: "quality" },
          { codec: "avc1.42002a", latencyMode: "realtime" },
        ];
        let supportedCfg = null;
        for (const c of codecCandidates) {
          try {
            const cfg = {
              codec: c.codec,
              width: w,
              height: h,
              bitrate: targetBps,
              bitrateMode: "variable",
              framerate: recEffectiveFps,
              latencyMode: c.latencyMode,
              avc: { format: "avc" },
            };
            const res = await VideoEncoder.isConfigSupported(cfg);
            if (res && res.supported) {
              supportedCfg = res.config || cfg;
              break;
            }
          } catch (_) {}
        }
        if (!supportedCfg) return false;

        wcChunks = [];
        wcAvcCBytes = null;
        wcFrameCount = 0;
        wcCodecUsed = supportedCfg.codec;

        try {
          wcEncoder = new VideoEncoder({
            output: (chunk, meta) => {
              if (!wcAvcCBytes && meta && meta.decoderConfig && meta.decoderConfig.description) {
                const desc = meta.decoderConfig.description;
                wcAvcCBytes = desc instanceof Uint8Array
                  ? desc.slice()
                  : new Uint8Array(ArrayBuffer.isView(desc) ? desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength) : desc.slice(0));
              }
              const data = new Uint8Array(chunk.byteLength);
              chunk.copyTo(data);
              wcChunks.push({
                data,
                isKey: chunk.type === "key",
                ptsUs: chunk.timestamp || 0,
              });
            },
            error: () => { /* handled on flush/finalize */ },
          });
          wcEncoder.configure(supportedCfg);
        } catch (_) {
          wcEncoder = null;
          return false;
        }

        // Parallel ultra-lightweight audio carrier via 16x16 dummy canvas (only 1 video frame!)
        wcAudioChunks = [];
        wcAudioRecorder = null;
        if (mediaAudioDest && mediaAudioDest.stream && mediaAudioDest.stream.getAudioTracks().length > 0) {
          try {
            const dummy = document.createElement("canvas");
            dummy.width = 16;
            dummy.height = 16;
            const dctx = dummy.getContext("2d");
            dctx.fillStyle = "#000000";
            dctx.fillRect(0, 0, 16, 16);
            const dummyStream = dummy.captureStream(0);
            const dvt = dummyStream.getVideoTracks()[0];
            const tracks = [...(dvt ? [dvt] : []), ...mediaAudioDest.stream.getAudioTracks()];
            const aStream = new MediaStream(tracks);
            const aCandidates = [
              "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
              "video/mp4;codecs=avc1,mp4a.40.2",
              "video/mp4",
            ];
            let aMime = "";
            for (const m of aCandidates) {
              if (MediaRecorder.isTypeSupported(m)) { aMime = m; break; }
            }
            if (aMime) {
              wcAudioRecorder = new MediaRecorder(aStream, {
                mimeType: aMime,
                audioBitsPerSecond: 128_000,
                videoBitsPerSecond: 24_000,
              });
              wcAudioRecorder.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) wcAudioChunks.push(ev.data);
              };
              wcAudioRecorder.start();
              if (dvt && typeof dvt.requestFrame === "function") {
                try { dvt.requestFrame(); } catch (_) {}
              }
            }
          } catch (_) {
            wcAudioRecorder = null;
          }
        }

        wcActive = true;
        wcFinalizing = false;
        recVideoTrack = null;
        recFrameInterval = 1 / recEffectiveFps;
        recFrameAcc = 0;
        return true;
      }

      async function finalizeWebCodecsExport(durMs) {
        if (wcFinalizing) return;
        wcFinalizing = true;
        wcActive = false;
        try {
          let audioBlob = null;
          if (wcAudioRecorder && wcAudioRecorder.state === "recording") {
            audioBlob = await new Promise((resolve) => {
              wcAudioRecorder.onstop = () => {
                const mime = wcAudioRecorder.mimeType || "video/mp4";
                resolve(wcAudioChunks.length > 0 ? new Blob(wcAudioChunks, { type: mime }) : null);
              };
              try { wcAudioRecorder.stop(); } catch (_) { resolve(null); }
            });
          }
          if (wcEncoder && wcEncoder.state === "configured") {
            await wcEncoder.flush();
          }
          if (wcEncoder) {
            try { wcEncoder.close(); } catch (_) {}
            wcEncoder = null;
          }
          if (wcChunks.length === 0 || !wcAvcCBytes) {
            recOverlay.classList.remove("show");
            setRecordingLocks(false);
            updateStatusUI();
            showToast("WebCodecs 编码未产出有效帧，请取消勾选「智能高压缩」重试");
            return;
          }
          const muxed = await buildWebCodecsAvc1Mp4({
            width: canvas.width & ~1,
            height: canvas.height & ~1,
            fps: recEffectiveFps,
            chunks: wcChunks,
            avcCBytes: wcAvcCBytes,
            audioBlob,
          });
          wcChunks = [];
          wcAudioChunks = [];
          wcAudioRecorder = null;
          const note = ` · WebCodecs 高压缩标准MP4${muxed.hasAudio ? " + AAC" : "（静音）"}`;
          finalizeExportModal(muxed.blob, `video/mp4;codecs=${wcCodecUsed},mp4a.40.2`, "mp4", durMs, note);
        } catch (err) {
          wcEncoder = null;
          wcAudioRecorder = null;
          recOverlay.classList.remove("show");
          setRecordingLocks(false);
          updateStatusUI();
          showToast("MP4 混流失败，请取消勾选「智能高压缩」重试");
        } finally {
          wcFinalizing = false;
        }
      }

      async function startRecording() {
        if (!window.MediaRecorder && typeof window.VideoEncoder !== "function") {
          showToast("当前浏览器不支持网页录制，请换用 Chrome / Edge / Safari");
          return;
        }
        try {
          await unlockAudio();
          applyCanvasLayout(false);
          if (typeof isArenaMode === "function" && isArenaMode()) {
            const seedEl = el("arenaSeedInput");
            if (seedEl && Number.isFinite(Number(seedEl.value))) {
              config.arenaSeed = Math.round(Number(seedEl.value));
            }
            arenaPhase = "play";
            if (typeof updateArenaPhaseUI === "function") updateArenaPhaseUI();
            resetArenaSim(false, { skipAudio: true });
          } else {
            resetSim(false, { skipAudio: true });
          }
          render(1);

          updateExportFormatUI();
          const activeFps = (typeof isArenaMode === "function" && isArenaMode())
            ? (Number(config.arenaExportFps) || config.exportFps)
            : config.exportFps;
          recEffectiveFps = config.mobileCompatRec ? Math.min(60, activeFps) : activeFps;
          const targetBps = computeVideoBitrate(recEffectiveFps);

          // Preferred path: WebCodecs H.264 High Profile + pure-JS faststart MP4 muxer (crisp & compact!)
          if (await tryStartWebCodecsRecorder(targetBps)) {
            emitRecordingFrame();
            recStartMs = performance.now();
            recTailRemaining = 0;
            recOverlay.classList.add("show");
            setRecordingLocks(true);
            updateStatusUI();
            await new Promise((r) => setTimeout(r, 65));
            if (isRecording()) {
              if (typeof isArenaMode === "function" && isArenaMode()) {
                resetArenaSim(true);
              } else {
                beginRunFromZero({ isRecStart: true });
              }
              showToast(`已启动高压缩录制（.MP4 · ${recEffectiveFps}fps · ${(targetBps / 1e6).toFixed(1)}Mbps）`);
            }
            return;
          }

          if (!canvas.captureStream) {
            showToast("当前浏览器不支持网页录制，请换用 Chrome / Edge / Safari");
            return;
          }

          // Fallback path: MediaRecorder CFR pacing
          let videoStream;
          let useManualPacing = false;
          if (config.mobileCompatRec || recEffectiveFps <= 60) {
            try {
              videoStream = canvas.captureStream(0);
              const vt = videoStream.getVideoTracks()[0];
              if (vt && typeof vt.requestFrame === "function") {
                recVideoTrack = vt;
                recFrameInterval = 1 / recEffectiveFps;
                recFrameAcc = 0;
                useManualPacing = true;
              }
            } catch (_) {}
          }
          if (!useManualPacing) {
            recVideoTrack = null;
            recFrameInterval = 0;
            recFrameAcc = 0;
            videoStream = canvas.captureStream(recEffectiveFps);
          }

          const tracks = [...videoStream.getVideoTracks()];
          if (mediaAudioDest && mediaAudioDest.stream) {
            tracks.push(...mediaAudioDest.stream.getAudioTracks());
          }
          const combined = new MediaStream(tracks);

          recordedChunks = [];
          const optAttempts = [];
          if (chosenMime) {
            // Avoid unbounded VBR hardware spike on <=16 Mbps targets in MediaRecorder fallback
            if (targetBps > 16_000_000) {
              optAttempts.push({ mimeType: chosenMime, videoBitsPerSecond: targetBps, audioBitsPerSecond: 128_000, videoBitrateMode: "variable" });
            }
            optAttempts.push({ mimeType: chosenMime, videoBitsPerSecond: targetBps, audioBitsPerSecond: 128_000 });
            optAttempts.push({ mimeType: chosenMime, videoBitsPerSecond: targetBps });
            optAttempts.push({ mimeType: chosenMime });
          } else {
            optAttempts.push({ videoBitsPerSecond: targetBps, audioBitsPerSecond: 128_000 });
          }
          mediaRecorder = null;
          for (const opts of optAttempts) {
            try {
              mediaRecorder = new MediaRecorder(combined, opts);
              break;
            } catch (_) {}
          }
          if (!mediaRecorder) mediaRecorder = new MediaRecorder(combined);

          mediaRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
          };

          mediaRecorder.onstop = async () => {
            const finalMime = (mediaRecorder && mediaRecorder.mimeType) || chosenMime || `video/${chosenExt}`;
            const ext = finalMime.includes("mp4") ? "mp4" : "webm";
            const durMs = Math.max(0, performance.now() - recStartMs);
            const rawBlob = new Blob(recordedChunks, { type: finalMime });
            let patched = rawBlob;
            let statusNote = "";
            if (ext === "mp4") {
              const res = await remuxFmp4ToStandardMp4(rawBlob);
              patched = res.blob;
              if (res.remuxed) statusNote = " · 已转为标准MP4";
            } else if (config.fixWebmDuration && ext === "webm" && durMs > 0) {
              patched = await fixWebmDuration(rawBlob, durMs);
              if (patched !== rawBlob) statusNote = " · 已修补时长头";
            }
            finalizeExportModal(patched, finalMime, ext, durMs, statusNote);
          };

          mediaRecorder.start();
          if (recVideoTrack) {
            try { recVideoTrack.requestFrame(); } catch (_) {}
          }
          recStartMs = performance.now();
          recTailRemaining = 0;
          recOverlay.classList.add("show");
          setRecordingLocks(true);
          updateStatusUI();

          await new Promise((r) => setTimeout(r, 65));
          if (isRecording()) {
            if (typeof isArenaMode === "function" && isArenaMode()) {
              resetArenaSim(true);
            } else {
              beginRunFromZero({ isRecStart: true });
            }
            showToast(`已启动录制（.${chosenExt.toUpperCase()} · ${recEffectiveFps}fps），达标自动收尾`);
          }
        } catch (err) {
          wcActive = false;
          mediaRecorder = null;
          recVideoTrack = null;
          recFrameInterval = 0;
          recFrameAcc = 0;
          recTailRemaining = 0;
          recOverlay.classList.remove("show");
          setRecordingLocks(false);
          updateStatusUI();
          showToast("录制启动失败，请刷新页面或更换浏览器重试");
        }
      }

      function stopRecording() {
        const durMs = Math.max(0, performance.now() - recStartMs);
        recTailRemaining = 0;
        running = false;
        stopAllVoices(0.04);
        pauseBgm();
        if (wcActive) {
          finalizeWebCodecsExport(durMs);
          updateStatusUI();
          return;
        }
        if (mediaRecorder && mediaRecorder.state === "recording") {
          mediaRecorder.stop();
        }
        updateStatusUI();
      }

      function triggerDownload() {
        if (!lastBlobUrl) return;
        const a = document.createElement("a");
        a.href = lastBlobUrl;
        a.download = lastFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast(`已尝试下载 ${lastFilename}（若未弹出请在弹窗内手动保存）`);
      }

      function markRhythmCustom() {
        if (config.rhythmPreset !== "custom") {
          config.rhythmPreset = "custom";
          el("rhythmPreset").value = "custom";
        }
      }

      function markGameplayCustom() {
        if (config.gameplayPreset !== "custom") {
          config.gameplayPreset = "custom";
          el("gameplayPreset").value = "custom";
        }
      }

      function syncSeedPresetUI() {
        const s = Number(config.seed);
        el("seedPreset").value = SEED_PRESET_IDS.has(s) ? String(s) : "custom";
        const box = el("autoSeedResults");
        if (box) {
          box.querySelectorAll(".seed-chip").forEach((chip) => {
            chip.classList.toggle("active", Number(chip.dataset.seed) === s);
          });
        }
      }

      function normalizeConfigObject(parsed) {
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
        Object.assign(config, DEFAULT_CONFIG, parsed);
        config.aspectRatio = config.aspectRatio === "9:16" ? "9:16" : "1:1";
        const rVal = Number(config.exportRes);
        config.exportRes = rVal === 720 ? 720 : rVal === 1440 ? 1440 : 1080;
        const fpsList = [30, 60, 90, 120, 144, 165, 240];
        config.exportFps = fpsList.includes(Number(config.exportFps)) ? Number(config.exportFps) : 60;
        config.outerRingCollision = typeof parsed.outerRingCollision === "boolean" ? parsed.outerRingCollision : true;
        config.pauseOnReset = typeof parsed.pauseOnReset === "boolean" ? parsed.pauseOnReset : true;
        config.countPopFx = typeof parsed.countPopFx === "boolean" ? parsed.countPopFx : true;
        config.bgColor = typeof config.bgColor === "string" && config.bgColor ? config.bgColor : "#f8fafc";
        config.textColor = typeof config.textColor === "string" && config.textColor ? config.textColor : "#18181b";
        config.ringColor = typeof config.ringColor === "string" && config.ringColor ? config.ringColor : "#18181b";
        config.highlightColor = typeof config.highlightColor === "string" && config.highlightColor ? config.highlightColor : "#ef4444";
        config.ringColor2 = typeof config.ringColor2 === "string" && config.ringColor2 ? config.ringColor2 : "#ff4d79";
        config.trailColor = typeof config.trailColor === "string" && config.trailColor ? config.trailColor : "#3b82f6";
        config.particleColor = typeof config.particleColor === "string" && config.particleColor ? config.particleColor : "#3b82f6";
        config.defaultBallSkin = ["flat_palette", "flat_single", "classic_gloss"].includes(config.defaultBallSkin) ? config.defaultBallSkin : "flat_palette";
        config.defaultBallBorder = ["white", "none", "dark"].includes(config.defaultBallBorder) ? config.defaultBallBorder : "white";
        config.defaultBallColor = typeof config.defaultBallColor === "string" && config.defaultBallColor ? config.defaultBallColor : "#3b82f6";
        config.bgMode = ["solid", "image", "chroma_green", "chroma_blue", "chroma_magenta"].includes(config.bgMode) ? config.bgMode : "solid";
        config.bgFitMode = ["cover", "contain", "stretch"].includes(config.bgFitMode) ? config.bgFitMode : "cover";
        config.bgOpacity = Math.max(0.1, Math.min(1, Number(config.bgOpacity) || 1));
        config.bgBlur = Math.max(0, Math.min(24, Number(config.bgBlur) || 0));
        config.bgDim = Math.max(-50, Math.min(50, Number(config.bgDim) || 0));
        config.chromaCleanEdges = typeof parsed.chromaCleanEdges === "boolean" ? parsed.chromaCleanEdges : true;
        config.spriteFitMode = ["contain", "area", "cover"].includes(config.spriteFitMode) ? config.spriteFitMode : "contain";
        config.spriteScale = Math.max(0.4, Math.min(2.5, Number(config.spriteScale) || 1));
        config.hitboxScale = Math.max(0.35, Math.min(1.8, Number(config.hitboxScale) || 1));
        config.spriteRadius = Math.max(16, Math.min(140, Number(config.spriteRadius) || 58));
        config.ringRadius = Math.max(80, Math.min(490, Number(config.ringRadius) || RING_R));
        config.gapAngleDeg = Number.isFinite(Number(config.gapAngleDeg)) ? Math.max(10, Math.min(180, Number(config.gapAngleDeg))) : 62;
        config.showHitbox = !!config.showHitbox;
        config.ringStyle = ["solid", "gradient", "rainbow"].includes(config.ringStyle) ? config.ringStyle : "solid";
        config.ringEscapeFx = typeof parsed.ringEscapeFx === "boolean" ? parsed.ringEscapeFx : true;
        config.ringGlow = !!config.ringGlow;
        config.ringGlowSize = Math.max(6, Math.min(36, Number(config.ringGlowSize) || 18));
        config.ringLayerCount = Math.max(1, Math.min(30, Math.round(Number(config.ringLayerCount) || 1)));
        config.ringLayoutMode = config.ringLayoutMode === "subdivide" ? "subdivide" : "expand";
        config.ringLayerGap = Number.isFinite(Number(config.ringLayerGap)) ? Math.max(40, Math.min(1000, Number(config.ringLayerGap))) : 160;
        config.cameraEnabled = !!config.cameraEnabled;
        config.cameraPreset = (typeof CAMERA_PRESETS !== "undefined" && CAMERA_PRESETS[config.cameraPreset]) ? config.cameraPreset : "custom";
        config.cameraZoom = Number.isFinite(Number(config.cameraZoom)) ? Math.max(0.15, Math.min(6, Number(config.cameraZoom))) : 1.0;
        // Seamless v3.9 -> v4.0 camera target migration
        if (config.cameraTarget === "outermost") config.cameraTarget = "leader";
        if (config.cameraTarget === "latest") config.cameraTarget = "ob_tour";
        config.cameraTarget = ["relay", "leader", "centroid", "ob_tour", "first"].includes(config.cameraTarget) ? config.cameraTarget : "relay";
        config.cameraOnEscape = ["keep_following", "switch_inside", "return_ring"].includes(config.cameraOnEscape) ? config.cameraOnEscape : "keep_following";
        config.cameraAllEscaped = config.cameraAllEscaped === "return_center" ? "return_center" : "follow_last";
        config.cameraSmooth = Number.isFinite(Number(config.cameraSmooth)) ? Math.max(0, Math.min(95, Number(config.cameraSmooth))) : 0;
        config.cameraSwitchSec = Number.isFinite(Number(config.cameraSwitchSec)) ? Math.max(0.1, Math.min(2.5, Number(config.cameraSwitchSec))) : 0.65;
        config.cameraSwitchArc = Number.isFinite(Number(config.cameraSwitchArc)) ? Math.max(0, Math.min(45, Number(config.cameraSwitchArc))) : 12;
        config.cameraHoldSec = Number.isFinite(Number(config.cameraHoldSec)) ? Math.max(0.5, Math.min(10.0, Number(config.cameraHoldSec))) : 2.4;
        config.cameraAutoZoom = typeof parsed.cameraAutoZoom === "boolean" ? parsed.cameraAutoZoom : true;
        config.cameraReticleMode = ["preview_only", "always", "off"].includes(config.cameraReticleMode) ? config.cameraReticleMode : "preview_only";
        config.cameraWheelMode = config.cameraWheelMode === "switch_ball" ? "switch_ball" : "zoom";
        config.cameraWorldBg = typeof parsed.cameraWorldBg === "boolean" ? parsed.cameraWorldBg : true;
        config.cameraGrid = typeof parsed.cameraGrid === "boolean" ? parsed.cameraGrid : true;
        config.ringGapCount = [1, 2, 3, 4].includes(Number(config.ringGapCount)) ? Number(config.ringGapCount) : 1;
        config.multiRingSpawnRule = config.multiRingSpawnRule === "every_layer" ? "every_layer" : "outer_only";
        config.layerPhaseDeg = Math.max(0, Math.min(180, Number(config.layerPhaseDeg) || 120));
        config.layerAltDir = typeof parsed.layerAltDir === "boolean" ? parsed.layerAltDir : true;
        config.layerSpeedMul = Math.max(0.5, Math.min(1.6, Number(config.layerSpeedMul) || 0.85));
        config.dynSpeedStep = Math.max(-30, Math.min(40, Number(config.dynSpeedStep) || 0));
        config.dynGapStep = Math.max(-6, Math.min(6, Number(config.dynGapStep) || 0));
        config.dynRadiusStep = Math.max(-8, Math.min(4, Number(config.dynRadiusStep) || 0));
        config.dynReverseOnEscape = !!config.dynReverseOnEscape;
        config.ballSizeMode = ["fixed", "shrink_new", "shrink_all", "random_range"].includes(config.ballSizeMode) ? config.ballSizeMode : "fixed";
        config.ballShrinkPct = Math.max(0, Math.min(8, Number(config.ballShrinkPct) || 0));
        config.trail = typeof parsed.trail === "boolean" ? parsed.trail : false;
        config.trailPreset = ["flat_match", "soft_glow", "solid_ribbon", "rainbow", "ghost", "sparkle_dots"].includes(config.trailPreset) ? config.trailPreset : "flat_match";
        config.trailLen = Math.max(4, Math.min(28, Number(config.trailLen) || 10));
        config.particlePreset = ["flat_geo", "star4", "star5", "heart", "circle", "confetti", "petal", "custom"].includes(config.particlePreset) ? config.particlePreset : "flat_geo";
        config.particleCount = Math.max(3, Math.min(24, Number(config.particleCount) || 8));
        // Seamless upgrade: untouched legacy default visual cache migrates cleanly to modern flat solid skin
        if (
          parsed.defaultBallSkin === undefined &&
          parsed.bgColor === "#ffffff" &&
          parsed.textColor === "#111111" &&
          parsed.ringColor === "#111111" &&
          parsed.highlightColor === "#e60012" &&
          parsed.trail === true &&
          parsed.trailPreset === "soft_glow" &&
          parsed.particlePreset === "star4" &&
          typeof VISUAL_SKIN_PRESETS !== "undefined" &&
          VISUAL_SKIN_PRESETS.flat_modern
        ) {
          Object.assign(config, VISUAL_SKIN_PRESETS.flat_modern);
        }
        config.safetyMax = Math.max(20, Math.min(300, Number(config.safetyMax) || 120));
        // Backward-compatibility migration for legacy audioChaos JSON configs
        if (typeof parsed.collisionAudioMode !== "string" && typeof parsed.audioChaos === "string") {
          if (parsed.audioChaos === "mute") {
            config.collisionAudioMode = "mute";
            config.escapeAudioEnabled = false;
          } else if (parsed.audioChaos === "escape") {
            config.collisionAudioMode = "mute";
            config.escapeAudioEnabled = true;
          } else if (parsed.audioChaos === "balanced") {
            config.collisionAudioMode = "wall_only";
            config.escapeAudioEnabled = true;
          } else {
            config.collisionAudioMode = "wall_and_ball";
            config.escapeAudioEnabled = true;
          }
        }
        config.collisionAudioMode = ["wall_and_ball", "wall_only", "mute"].includes(config.collisionAudioMode) ? config.collisionAudioMode : "wall_and_ball";
        config.escapeAudioEnabled = typeof config.escapeAudioEnabled === "boolean" ? config.escapeAudioEnabled : true;
        config.escapeFallbackMode = ["synth", "collision"].includes(config.escapeFallbackMode) ? config.escapeFallbackMode : "synth";
        config.collisionVolume = Number.isFinite(Number(config.collisionVolume)) ? Math.max(0, Math.min(1.5, Number(config.collisionVolume))) : 0.9;
        config.escapeVolume = Number.isFinite(Number(config.escapeVolume)) ? Math.max(0, Math.min(1.5, Number(config.escapeVolume))) : 1.0;
        config.escapeCooldownMs = Number.isFinite(Number(config.escapeCooldownMs)) ? Math.max(0, Math.min(300, Number(config.escapeCooldownMs))) : 20;
        config.escapePolyphony = Number.isFinite(Number(config.escapePolyphony)) ? Math.max(1, Math.min(32, Number(config.escapePolyphony))) : 12;
        config.bgmEnabled = typeof parsed.bgmEnabled === "boolean" ? parsed.bgmEnabled : true;
        config.bgmLoop = typeof parsed.bgmLoop === "boolean" ? parsed.bgmLoop : true;
        config.bgmVolume = Number.isFinite(Number(config.bgmVolume)) ? Math.max(0, Math.min(1.5, Number(config.bgmVolume))) : 0.45;
        config.bgmDucking = typeof parsed.bgmDucking === "boolean" ? parsed.bgmDucking : true;
        config.bgmDuckAmount = Number.isFinite(Number(config.bgmDuckAmount)) ? Math.max(0.1, Math.min(0.8, Number(config.bgmDuckAmount))) : 0.35;
        config.bgmResetMode = config.bgmResetMode === "always" ? "always" : "record_only";
        config.milestoneEnabled = !!config.milestoneEnabled;
        config.milestonePickMode = config.milestonePickMode === "random" ? "random" : "order";
        config.milestoneVolume = Number.isFinite(Number(config.milestoneVolume)) ? Math.max(0, Math.min(1.5, Number(config.milestoneVolume))) : 1.15;
        config.milestoneFx = ["banner_and_shake", "banner_only", "shake_only", "audio_only"].includes(config.milestoneFx) ? config.milestoneFx : "banner_and_shake";
        config.milestoneLayout = ["img_top", "text_top", "overlay", "image_only", "text_only"].includes(config.milestoneLayout) ? config.milestoneLayout : "img_top";
        config.milestoneLayer = config.milestoneLayer === "behind_ring" ? "behind_ring" : "top";
        config.milestonePosPreset = ["ring_top", "center", "bottom", "top_left", "top_right", "bottom_left", "bottom_right"].includes(config.milestonePosPreset) ? config.milestonePosPreset : "ring_top";
        config.milestoneOffsetX = Number.isFinite(Number(config.milestoneOffsetX)) ? Math.max(-540, Math.min(540, Number(config.milestoneOffsetX))) : 0;
        config.milestoneOffsetY = Number.isFinite(Number(config.milestoneOffsetY)) ? Math.max(-960, Math.min(960, Number(config.milestoneOffsetY))) : 0;
        config.milestoneImgSize = Number.isFinite(Number(config.milestoneImgSize)) ? Math.max(20, Math.min(8000, Number(config.milestoneImgSize))) : 300;
        config.milestoneImgRot = Number.isFinite(Number(config.milestoneImgRot)) ? Math.max(-30, Math.min(30, Number(config.milestoneImgRot))) : 0;
        config.milestoneImgShape = ["none", "rounded", "circle"].includes(config.milestoneImgShape) ? config.milestoneImgShape : "none";
        config.milestoneTextSize = Number.isFinite(Number(config.milestoneTextSize)) ? Math.max(20, Math.min(110, Number(config.milestoneTextSize))) : 44;
        config.milestoneTextColor = typeof config.milestoneTextColor === "string" && config.milestoneTextColor ? config.milestoneTextColor : "#ffffff";
        config.milestoneStrokeColor = typeof config.milestoneStrokeColor === "string" && config.milestoneStrokeColor ? config.milestoneStrokeColor : "#111827";
        config.milestoneStrokeWidth = Number.isFinite(Number(config.milestoneStrokeWidth)) ? Math.max(0, Math.min(14, Number(config.milestoneStrokeWidth))) : 0;
        config.milestoneShowPlate = typeof parsed.milestoneShowPlate === "boolean" ? parsed.milestoneShowPlate : true;
        config.milestonePlateColor = typeof parsed.milestonePlateColor === "string" && parsed.milestonePlateColor ? parsed.milestonePlateColor : (config.highlightColor || "#e60012");
        config.milestonePlateOpacity = Number.isFinite(Number(config.milestonePlateOpacity)) ? Math.max(0.05, Math.min(1, Number(config.milestonePlateOpacity))) : 0.92;
        config.milestoneDurationMode = config.milestoneDurationMode === "match_audio" ? "match_audio" : "fixed";
        config.milestoneDurationSec = Number.isFinite(Number(config.milestoneDurationSec)) ? Math.max(0.3, Math.min(8, Number(config.milestoneDurationSec))) : 1.8;
        config.milestoneOpacity = Number.isFinite(Number(config.milestoneOpacity)) ? Math.max(0.05, Math.min(1, Number(config.milestoneOpacity))) : 1.0;
        config.milestoneAlphaCurve = ["fade_in_out", "instant_fade_out", "pulse", "constant"].includes(config.milestoneAlphaCurve) ? config.milestoneAlphaCurve : "fade_in_out";
        config.milestoneFadeInSec = Number.isFinite(Number(config.milestoneFadeInSec)) ? Math.max(0, Math.min(2, Number(config.milestoneFadeInSec))) : 0.25;
        config.milestoneFadeOutSec = Number.isFinite(Number(config.milestoneFadeOutSec)) ? Math.max(0, Math.min(3, Number(config.milestoneFadeOutSec))) : 0.45;
        config.milestoneAnim = ["pop", "fade", "slide_up", "slide_down", "slide_left", "slide_right", "slam"].includes(config.milestoneAnim) ? config.milestoneAnim : "pop";
        config.milestoneIdleMotion = ["none", "float", "shake"].includes(config.milestoneIdleMotion) ? config.milestoneIdleMotion : "none";
        config.audioAutoTrim = typeof parsed.audioAutoTrim === "boolean" ? parsed.audioAutoTrim : true;
        config.audioAutoNorm = typeof parsed.audioAutoNorm === "boolean" ? parsed.audioAutoNorm : true;
        config.audioPickMode = ["random_no_repeat", "random", "cycle"].includes(config.audioPickMode) ? config.audioPickMode : "random_no_repeat";
        config.escapePickMode = ["random_no_repeat", "random", "cycle"].includes(config.escapePickMode) ? config.escapePickMode : "random_no_repeat";
        config.audioOverflowMode = ["drop_new", "steal_oldest"].includes(config.audioOverflowMode) ? config.audioOverflowMode : "drop_new";
        const isPreV36Config = parsed.introVolume === undefined;
        config.introVolume = Number.isFinite(Number(parsed.introVolume))
          ? Math.max(0, Math.min(1.5, Number(parsed.introVolume)))
          : 0.95;
        if (isPreV36Config && parsed.introAudioMode === "start_exclusive") {
          config.introAudioMode = "start_mute_collision";
        }
        config.introAudioMode = ["on_start", "start_mute_collision", "first_hit", "start_exclusive"].includes(config.introAudioMode)
          ? config.introAudioMode
          : "on_start";
        config.audioMaxDur = Number(config.audioMaxDur) || 0;
        config.escapeMaxDur = Number(config.escapeMaxDur) || 0;
        config.escapePitchJitter = !!config.escapePitchJitter;
        config.introHoldMode = ["fixed", "auto_intro", "none"].includes(config.introHoldMode) ? config.introHoldMode : "fixed";
        config.introHoldSec = Math.max(0, Math.min(3, Number.isFinite(Number(config.introHoldSec)) ? Number(config.introHoldSec) : 0.3));
        config.introHoldSpinRing = !!config.introHoldSpinRing;
        config.muteFastForward = typeof parsed.muteFastForward === "boolean" ? parsed.muteFastForward : true;
        config.recAutoStopMode = ["on_pause", "on_any_limit", "after_one_reset", "manual"].includes(config.recAutoStopMode) ? config.recAutoStopMode : "on_pause";
        config.recTailSec = Math.max(0, Math.min(2, Number.isFinite(Number(config.recTailSec)) ? Number(config.recTailSec) : 0.6));
        config.fixWebmDuration = typeof parsed.fixWebmDuration === "boolean" ? parsed.fixWebmDuration : true;
        config.exportFormat = config.exportFormat === "webm" ? "webm" : "mp4";
        if (config.exportQuality === "compact") config.exportQuality = "ultra_slim";
        config.exportQuality = ["ultra_slim", "smart_hd", "balanced", "high", "ultra"].includes(config.exportQuality) ? config.exportQuality : "smart_hd";
        config.useWebCodecs = typeof parsed.useWebCodecs === "boolean" ? parsed.useWebCodecs : true;
        config.mobileCompatRec = typeof parsed.mobileCompatRec === "boolean" ? parsed.mobileCompatRec : true;
        config.appMode = config.appMode === "cyber_arena" ? "cyber_arena" : "classic_ring";
        config.arenaTemplate = ["vertical_classic", "cyber_skill_arena", "multiplier_frenzy", "gladiator_royale", "portal_pinball", "blank_canvas", "custom"].includes(config.arenaTemplate) ? config.arenaTemplate : "vertical_classic";
        config.arenaSizePreset = ["vertical_track", "grand_colosseum", "compact_box"].includes(config.arenaSizePreset) ? config.arenaSizePreset : "vertical_track";
        config.arenaRosterMode = config.arenaRosterMode === "total_pool" ? "total_pool" : "each_sprite";
        config.arenaPerSpriteCount = Math.max(1, Math.min(5, Math.round(Number(config.arenaPerSpriteCount) || 1)));
        config.arenaTotalSpawnCount = Math.max(2, Math.min(60, Math.round(Number(config.arenaTotalSpawnCount) || 8)));
        config.arenaWinRule = ["first_finish", "last_alive", "faction_target", "sandbox"].includes(config.arenaWinRule) ? config.arenaWinRule : "first_finish";
        config.arenaTargetCount = Math.max(2, Math.min(120, Math.round(Number(config.arenaTargetCount) || 12)));
        config.arenaHpEnabled = typeof parsed.arenaHpEnabled === "boolean" ? parsed.arenaHpEnabled : true;
        config.arenaMaxHp = Math.max(10, Math.min(500, Math.round(Number(config.arenaMaxHp) || 100)));
        config.arenaTrapDmg = Math.max(1, Math.min(500, Math.round(Number(config.arenaTrapDmg) || 35)));
        config.arenaPvpDmg = Math.max(0, Math.min(50, Math.round(Number(config.arenaPvpDmg) || 0)));
        config.arenaShowHpBar = typeof parsed.arenaShowHpBar === "boolean" ? parsed.arenaShowHpBar : true;
        config.arenaWinClimax = typeof parsed.arenaWinClimax === "boolean" ? parsed.arenaWinClimax : true;
        config.arenaHudBanner = typeof parsed.arenaHudBanner === "boolean" ? parsed.arenaHudBanner : true;
        config.arenaWorldW = Math.max(400, Math.min(100000, Math.round(Number(config.arenaWorldW) || 1080)));
        config.arenaWorldH = Math.max(400, Math.min(100000, Math.round(Number(config.arenaWorldH) || 2800)));
        config.arenaUnbounded = !!config.arenaUnbounded;
        config.arenaOutRule = ["free", "storm_zone", "bottom_void"].includes(config.arenaOutRule) ? config.arenaOutRule : "free";
        config.arenaStormSec = Math.max(10, Math.min(180, Number(config.arenaStormSec) || 35));
        config.arenaBrushSmooth = Number.isFinite(Number(config.arenaBrushSmooth)) ? Math.max(0, Math.min(100, Number(config.arenaBrushSmooth))) : 75;
        // Independent Cyber Arena canvas, text, rules, physics, seed & skill settings (v5.2)
        config.arenaSeed = Number.isFinite(Number(parsed.arenaSeed))
          ? Math.round(Number(parsed.arenaSeed))
          : (Number.isFinite(Number(parsed.seed)) ? Math.round(Number(parsed.seed)) : 82);
        config.arenaAspectRatio = ["1:1", "9:16", "16:9"].includes(parsed.arenaAspectRatio)
          ? parsed.arenaAspectRatio
          : (parsed.aspectRatio === "9:16" ? "9:16" : "1:1");
        const arResVal = Number(parsed.arenaExportRes);
        config.arenaExportRes = arResVal === 720 ? 720 : arResVal === 1440 ? 1440 : (Number(parsed.exportRes) === 720 ? 720 : Number(parsed.exportRes) === 1440 ? 1440 : 1080);
        const arFpsList = [30, 60, 90, 120, 144, 165, 240];
        config.arenaExportFps = arFpsList.includes(Number(parsed.arenaExportFps))
          ? Number(parsed.arenaExportFps)
          : (arFpsList.includes(Number(parsed.exportFps)) ? Number(parsed.exportFps) : 60);
        config.arenaCircleClip = !!parsed.arenaCircleClip;
        config.arenaSpriteFitMode = ["contain", "area", "cover"].includes(parsed.arenaSpriteFitMode) ? parsed.arenaSpriteFitMode : "contain";
        config.arenaBorderColor = typeof parsed.arenaBorderColor === "string" && parsed.arenaBorderColor ? parsed.arenaBorderColor : "#0f172a";
        config.arenaLine1 = typeof parsed.arenaLine1 === "string" ? parsed.arenaLine1 : "";
        config.arenaLine2 = typeof parsed.arenaLine2 === "string" ? parsed.arenaLine2 : "";
        config.arenaHighlight = typeof parsed.arenaHighlight === "string" ? parsed.arenaHighlight : "";
        config.arenaHighlightColor = typeof parsed.arenaHighlightColor === "string" && parsed.arenaHighlightColor ? parsed.arenaHighlightColor : "#e60012";
        config.arenaTextColor = typeof parsed.arenaTextColor === "string" && parsed.arenaTextColor ? parsed.arenaTextColor : "#111827";
        config.arenaTimeLimitSec = Number.isFinite(Number(parsed.arenaTimeLimitSec))
          ? Math.max(0, Math.min(300, Number(parsed.arenaTimeLimitSec)))
          : 0;
        config.arenaSafetyMax = Number.isFinite(Number(parsed.arenaSafetyMax))
          ? Math.max(20, Math.min(300, Math.round(Number(parsed.arenaSafetyMax))))
          : 120;
        config.arenaPauseOnReset = !!parsed.arenaPauseOnReset;
        config.arenaPhysicsPreset = (typeof PHYSICS_FEEL_PRESETS !== "undefined" && PHYSICS_FEEL_PRESETS[parsed.arenaPhysicsPreset])
          ? parsed.arenaPhysicsPreset
          : (parsed.arenaPhysicsPreset === "custom" ? "custom" : "classic_gravity");
        config.arenaGravity = Number.isFinite(Number(parsed.arenaGravity))
          ? Math.max(0, Math.min(4000, Number(parsed.arenaGravity)))
          : 1650;
        config.arenaBounce = Number.isFinite(Number(parsed.arenaBounce))
          ? Math.max(0.5, Math.min(1.15, Number(parsed.arenaBounce)))
          : 0.98;
        config.arenaConstantSpeedEnabled = !!parsed.arenaConstantSpeedEnabled;
        config.arenaConstantSpeedVal = Number.isFinite(Number(parsed.arenaConstantSpeedVal))
          ? Math.max(120, Math.min(1800, Number(parsed.arenaConstantSpeedVal)))
          : 560;
        config.arenaLinearDamping = Number.isFinite(Number(parsed.arenaLinearDamping))
          ? Math.max(0, Math.min(3, Number(parsed.arenaLinearDamping)))
          : 0;
        config.arenaSpriteRadius = Number.isFinite(Number(parsed.arenaSpriteRadius))
          ? Math.max(16, Math.min(140, Number(parsed.arenaSpriteRadius)))
          : 50;
        config.arenaSpriteScale = Number.isFinite(Number(parsed.arenaSpriteScale))
          ? Math.max(0.4, Math.min(2.5, Number(parsed.arenaSpriteScale)))
          : 1.0;
        config.arenaHitboxScale = Number.isFinite(Number(parsed.arenaHitboxScale))
          ? Math.max(0.35, Math.min(1.8, Number(parsed.arenaHitboxScale)))
          : 1.0;
        config.motionMode = ["upright", "rotate", "squash", "both"].includes(parsed.motionMode) ? parsed.motionMode : "both";
        config.arenaMotionMode = ["upright", "rotate", "squash", "both"].includes(parsed.arenaMotionMode) ? parsed.arenaMotionMode : "both";
        config.arenaFactionTrail = typeof parsed.arenaFactionTrail === "boolean" ? parsed.arenaFactionTrail : true;
        config.arenaSkillsEnabled = typeof parsed.arenaSkillsEnabled === "boolean" ? parsed.arenaSkillsEnabled : true;
        config.arenaSkillDmgMul = Number.isFinite(Number(parsed.arenaSkillDmgMul))
          ? Math.max(0.1, Math.min(5.0, Number(parsed.arenaSkillDmgMul)))
          : 1.0;
        config.arenaSkillCdMul = Number.isFinite(Number(parsed.arenaSkillCdMul))
          ? Math.max(0.2, Math.min(3.0, Number(parsed.arenaSkillCdMul)))
          : 1.0;
        config.arenaDmgNumbers = typeof parsed.arenaDmgNumbers === "boolean" ? parsed.arenaDmgNumbers : true;
        config.arenaTrackCareer = typeof parsed.arenaTrackCareer === "boolean" ? parsed.arenaTrackCareer : true;
        config.arenaRankSort = ["total", "paper", "actual", "winrate", "kills", "dmg", "elo"].includes(parsed.arenaRankSort) ? parsed.arenaRankSort : "total";
        // Battlefield entry & fighter asset/5-audio workbench config (v5.2)
        config.arenaSpawnEntryMode = ["simultaneous", "sequential_interval", "sequential_voice", "kof_relay"].includes(parsed.arenaSpawnEntryMode) ? parsed.arenaSpawnEntryMode : "simultaneous";
        config.arenaSpawnIntervalSec = Number.isFinite(Number(parsed.arenaSpawnIntervalSec)) ? Math.max(0.2, Math.min(15, Number(parsed.arenaSpawnIntervalSec))) : 1.8;
        config.arenaKofActiveMax = Number.isFinite(Number(parsed.arenaKofActiveMax)) ? Math.max(2, Math.min(16, Math.round(Number(parsed.arenaKofActiveMax)))) : 2;
        config.arenaFollowNewEntry = typeof parsed.arenaFollowNewEntry === "boolean" ? parsed.arenaFollowNewEntry : true;
        config.arenaFighterSpritePickMode = ["cycle", "random", "first"].includes(parsed.arenaFighterSpritePickMode) ? parsed.arenaFighterSpritePickMode : "cycle";
        config.arenaSynthFallback = typeof parsed.arenaSynthFallback === "boolean" ? parsed.arenaSynthFallback : true;
        config.arenaIntroPlayPolicy = ["random_one", "cycle_one", "all_together", "off"].includes(parsed.arenaIntroPlayPolicy) ? parsed.arenaIntroPlayPolicy : "random_one";
        config.arenaIntroVol = Number.isFinite(Number(parsed.arenaIntroVol)) ? Math.max(0, Math.min(1.5, Number(parsed.arenaIntroVol))) : 1.0;
        config.arenaHitAudioMode = ["wall_and_ball", "ball_only", "wall_only", "mute"].includes(parsed.arenaHitAudioMode) ? parsed.arenaHitAudioMode : "wall_and_ball";
        config.arenaHitCooldownMs = Number.isFinite(Number(parsed.arenaHitCooldownMs)) ? Math.max(0, Math.min(400, Number(parsed.arenaHitCooldownMs))) : 45;
        config.arenaHitVol = Number.isFinite(Number(parsed.arenaHitVol)) ? Math.max(0, Math.min(1.5, Number(parsed.arenaHitVol))) : 0.95;
        config.arenaHitPickMode = ["random_no_repeat", "random", "cycle"].includes(parsed.arenaHitPickMode) ? parsed.arenaHitPickMode : "random_no_repeat";
        config.arenaHitMaxDur = [0, 0.4, 0.6, 1, 1.5].includes(Number(parsed.arenaHitMaxDur)) ? Number(parsed.arenaHitMaxDur) : 0;
        config.arenaHitPitchJitter = !!parsed.arenaHitPitchJitter;
        config.arenaSkillVol = Number.isFinite(Number(parsed.arenaSkillVol)) ? Math.max(0, Math.min(1.5, Number(parsed.arenaSkillVol))) : 1.0;
        config.arenaHurtTrigger = parsed.arenaHurtTrigger === "hurt_and_death" ? "hurt_and_death" : "death_only";
        config.arenaHurtVol = Number.isFinite(Number(parsed.arenaHurtVol)) ? Math.max(0, Math.min(1.5, Number(parsed.arenaHurtVol))) : 1.0;
        config.arenaWinVol = Number.isFinite(Number(parsed.arenaWinVol)) ? Math.max(0, Math.min(1.5, Number(parsed.arenaWinVol))) : 1.1;
        config.hitboxMode = ["circle", "auto_contour", "auto_capsule", "auto_rect"].includes(config.hitboxMode) ? config.hitboxMode : "circle";
        config.physicsFeelPreset = (typeof PHYSICS_FEEL_PRESETS !== "undefined" && PHYSICS_FEEL_PRESETS[config.physicsFeelPreset]) ? config.physicsFeelPreset : "custom";
        config.constantSpeedEnabled = !!config.constantSpeedEnabled;
        config.constantSpeedVal = Math.max(120, Math.min(1800, Number(config.constantSpeedVal) || 560));
        config.linearDamping = Math.max(0, Math.min(3, Number(config.linearDamping) || 0));
        config.gravity = Number.isFinite(Number(config.gravity)) ? Math.max(0, Math.min(4000, Number(config.gravity))) : 1650;
        config.arenaMapData = (parsed.arenaMapData && typeof parsed.arenaMapData === "object" && Array.isArray(parsed.arenaMapData.items)) ? parsed.arenaMapData : null;
        config.autoSave = typeof parsed.autoSave === "boolean" ? parsed.autoSave : true;
        if (!RHYTHM_PRESETS[config.rhythmPreset]) config.rhythmPreset = "custom";
        if (!GAMEPLAY_PRESETS[config.gameplayPreset]) config.gameplayPreset = "custom";
      }

