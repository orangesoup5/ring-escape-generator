      function isFullscreenActive() {
        return !!(document.fullscreenElement === canvasWrap || document.webkitFullscreenElement === canvasWrap || isTheaterFallbackFs);
      }

      function updateSpectatorFocusUI() {
        const badge = el("stageFocusBadge");
        const fsLabel = el("fsFocusLabel");
        const freeBtn = el("btnFreeCamReset");
        const isPinned = config.cameraEnabled && !camFreeMode && camManualPinId > 0;
        let text = "🎯 未开启镜头";
        if (config.cameraEnabled) {
          if (camFreeMode) {
            text = "🖐 自由视角";
          } else if (camAnchorKind === "centroid") {
            text = "🌐 群像全景";
          } else if (camAnchorKind === "center") {
            text = "◎ 圆心全景";
          } else {
            text = isPinned ? `📌 锁定 #${camTrackedBallId}` : `🎯 跟随 #${camTrackedBallId}`;
          }
        }
        if (badge) {
          badge.textContent = text;
          badge.classList.toggle("pinned", isPinned || camFreeMode);
        }
        if (fsLabel) {
          fsLabel.textContent = config.cameraEnabled ? text : "🎯 开启镜头";
          fsLabel.classList.toggle("pinned", isPinned || camFreeMode);
        }
        if (freeBtn) {
          freeBtn.style.display = (config.cameraEnabled && camFreeMode) ? "inline-flex" : "none";
        }
        if (canvasWrap) {
          canvasWrap.classList.toggle("spectator-grab", !!(config.cameraEnabled || isFullscreenActive()));
        }
      }

      // Bindings: Controls <-> config
      function bindUI() {
        // Case-insensitive file-drag detector (ignores internal chip reordering drags!)
        const hasFiles = (e) => {
          if (internalChipDrag) return false;
          const dt = e.dataTransfer;
          if (!dt) return false;
          if (dt.types && Array.from(dt.types).some((t) => String(t).toLowerCase() === "files")) return true;
          if (dt.items && Array.from(dt.items).some((it) => it.kind === "file")) return true;
          return !!(dt.files && dt.files.length > 0);
        };

        // Sticky Tab Bar (A2) + Drag-over auto-switch
        document.querySelectorAll(".tab-btn").forEach((btn) => {
          btn.addEventListener("click", () => applyTab(btn.dataset.tabTarget));
          btn.addEventListener("dragenter", (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            applyTab(btn.dataset.tabTarget, false);
            btn.classList.add("drag-target");
            setTimeout(() => btn.classList.remove("drag-target"), 450);
          });
          btn.addEventListener("dragover", (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
          });
        });
        el("btnExpandAll").addEventListener("click", () => {
          document.querySelectorAll("details.section").forEach((s) => (s.open = true));
        });
        el("btnCollapseAll").addEventListener("click", () => {
          document.querySelectorAll("details.section").forEach((s) => (s.open = false));
        });

        // Auto-save config whenever any control inside controls-panel changes
        const controlsPanel = document.querySelector(".controls-panel");
        if (controlsPanel) {
          controlsPanel.addEventListener("input", scheduleSaveConfig);
          controlsPanel.addEventListener("change", scheduleSaveConfig);
        }

        // Global capture-phase gesture unlock (non-once, recovers after file picker/tab switch)
        const handleGlobalUnlock = () => {
          if (!audioCtx || audioCtx.state !== "running") {
            unlockAudio();
          }
        };
        document.addEventListener("pointerdown", handleGlobalUnlock, true);
        document.addEventListener("touchstart", handleGlobalUnlock, { capture: true, passive: true });
        document.addEventListener("keydown", handleGlobalUnlock, true);

        el("btnUnlockAudio").addEventListener("click", async () => {
          const ok = await unlockAudio();
          if (!ok) {
            showToast("浏览器暂未允许播放声音，请检查标签页/系统静音后重试");
            return;
          }
          if (isAllAudioMuted()) {
            showToast("声音已解锁，但当前所有通道已静音或主音量为 0");
            return;
          }
          if (typeof isArenaMode === "function" && isArenaMode()) {
            if (typeof playArenaSynthFallback === "function") playArenaSynthFallback("win", 0.85, { force: true });
          } else {
            triggerSound("escape", 1, { force: true });
          }
          showToast("声音已开启");
        });

        el("btnPlayPause").addEventListener("click", async () => {
          isScrubbing = false;
          const startingFromZero = !running && simTime === 0;
          await unlockAudio();
          if (typeof isArenaMode === "function" && isArenaMode()) {
            const sInp = el("arenaSeedInput");
            if (sInp && Number.isFinite(Number(sInp.value))) config.arenaSeed = Math.round(Number(sInp.value));
            if (arenaPhase === "edit" || startingFromZero || arenaWinnerState) {
              arenaPhase = "play";
              arenaSelectedId = 0;
              if (typeof updateArenaPropBar === "function") updateArenaPropBar();
              if (typeof updateArenaPhaseUI === "function") updateArenaPhaseUI();
              resetArenaSim(true);
              return;
            }
          }
          if (!running) {
            if (startingFromZero) {
              beginRunFromZero({ isRecStart: false });
            } else {
              running = true;
              if (bgmAudioEntry && config.bgmEnabled && !bgmPlaying) startBgm(false);
              updateStatusUI();
            }
          } else {
            running = false;
            stopAllVoices(0.03);
            pauseBgm();
            updateStatusUI();
          }
        });

        el("btnReset").addEventListener("click", () => {
          unlockAudio();
          if (typeof isArenaMode === "function" && isArenaMode()) {
            resetArenaSim(arenaPhase === "play", { skipAudio: arenaPhase !== "play" });
          } else {
            resetSim(!config.pauseOnReset);
          }
        });

        el("btnCaptureCover").addEventListener("click", captureCoverPng);
        el("btnCaptureCover2").addEventListener("click", captureCoverPng);
        el("btnRecord").addEventListener("click", startRecording);
        el("btnStopRecord").addEventListener("click", stopRecording);

        el("btnManualDownload").addEventListener("click", triggerDownload);
        el("btnShareVideo").addEventListener("click", async () => {
          if (!lastBlob) return;
          try {
            const file = new File([lastBlob], lastFilename, { type: lastBlob.type });
            await navigator.share({ files: [file], title: lastFilename });
          } catch (err) {
            if (err && err.name !== "AbortError") {
              showToast("当前环境不支持原生分享，请用系统浏览器下载");
            }
          }
        });
        el("btnCloseModal").addEventListener("click", () => {
          el("exportModal").classList.remove("open");
          el("exportPreview").pause();
        });

        // Keyboard shortcuts (Space: play/pause, R: reset, F: fullscreen, Left/Right: switch ball, Esc: exit theater)
        window.addEventListener("keydown", (e) => {
          const tag = document.activeElement?.tagName;
          if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
          if (e.code === "Space") {
            e.preventDefault();
            el("btnPlayPause").click();
          } else if (e.key === "r" || e.key === "R") {
            if (!e.ctrlKey && !e.metaKey && !e.altKey) {
              unlockAudio();
              resetSim(!config.pauseOnReset);
              showToast(config.pauseOnReset ? "已重置至第 0 帧，点击开始运行" : "已重置模拟");
            }
          } else if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            toggleFullscreenSpectator();
          } else if (e.code === "ArrowLeft" && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            const pick = cycleSpectatorBall(-1);
            if (pick) showToast(`已锁定观战 #${pick.id}`);
          } else if (e.code === "ArrowRight" && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            const pick = cycleSpectatorBall(1);
            if (pick) showToast(`已锁定观战 #${pick.id}`);
          } else if (e.code === "Escape" && isTheaterFallbackFs) {
            setFullscreenSpectator(false);
          }
        });

        // Format & Presets
        el("aspectRatio").addEventListener("change", (e) => {
          config.aspectRatio = e.target.value === "9:16" ? "9:16" : "1:1";
          bgCacheKey = "";
          applyCanvasLayout(true);
          showToast(`已切换画幅至 ${config.aspectRatio}（${canvas.width}×${canvas.height}）`);
        });

        el("exportRes").addEventListener("change", (e) => {
          const val = Number(e.target.value);
          config.exportRes = val === 720 ? 720 : val === 1440 ? 1440 : 1080;
          bgCacheKey = "";
          applyCanvasLayout(true);
          showToast(`画布已切换至 ${canvas.width}×${canvas.height}`);
        });

        el("exportFps").addEventListener("change", (e) => {
          const allowed = [30, 60, 90, 120, 144, 165, 240];
          const val = Number(e.target.value);
          config.exportFps = allowed.includes(val) ? val : 60;
          updateExportFormatUI();
        });

        el("rhythmPreset").addEventListener("change", (e) => {
          const key = e.target.value;
          if (key === "custom" || !RHYTHM_PRESETS[key]) {
            config.rhythmPreset = "custom";
            return;
          }
          Object.assign(config, RHYTHM_PRESETS[key]);
          config.rhythmPreset = key;
          syncControlsFromConfig();
          resetSim(!config.pauseOnReset);
          const label = e.target.options[e.target.selectedIndex].text.split("（")[0];
          showToast(`已应用预设：${label}`);
        });

        el("seedPreset").addEventListener("change", (e) => {
          const val = e.target.value;
          if (val === "custom") return;
          config.seed = Number(val);
          el("seedInput").value = String(config.seed);
          syncSeedPresetUI();
          markRhythmCustom();
          resetSim(!config.pauseOnReset);
          showToast(`已切换精选种子：Seed ${config.seed}`);
        });

        // Text & Colors
        const textBind = [
          ["txtLine1", "line1"],
          ["txtLine2", "line2"],
          ["txtHighlight", "highlight"],
          ["colorHighlight", "highlightColor"],
          ["txtCountTpl", "countTpl"],
          ["colorBg", "bgColor"],
          ["colorText", "textColor"],
          ["colorRing", "ringColor"],
          ["colorRing2", "ringColor2"],
        ];
        textBind.forEach(([id, key]) => {
          el(id).addEventListener("input", (e) => {
            config[key] = e.target.value;
            if (key === "bgColor") bgCacheKey = "";
          });
        });
        el("chkCountPopFx").addEventListener("change", (e) => (config.countPopFx = e.target.checked));

        // Background & Chroma Key (B2)
        el("bgMode").addEventListener("change", (e) => {
          config.bgMode = e.target.value;
          bgCacheKey = "";
        });
        el("bgFitMode").addEventListener("change", (e) => {
          config.bgFitMode = e.target.value;
          bgCacheKey = "";
        });
        el("rngBgOpacity").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.bgOpacity = v / 100;
          el("valBgOpacity").textContent = `${v}%`;
          bgCacheKey = "";
        });
        el("rngBgBlur").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.bgBlur = v;
          el("valBgBlur").textContent = `${v} px`;
          bgCacheKey = "";
        });
        el("rngBgDim").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.bgDim = v;
          el("valBgDim").textContent = `${v}%`;
          bgCacheKey = "";
        });
        el("chkChromaCleanEdges").addEventListener("change", (e) => {
          config.chromaCleanEdges = e.target.checked;
        });

        // Shared asset import helpers (retain rawBytes for IndexedDB & .ringpack.json export)
        const IMG_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i;
        const AUD_EXT_RE = /\.(wav|mp3|ogg|oga|m4a|aac|flac|webm|opus)$/i;
        const JSON_EXT_RE = /\.json$/i;
        const isImageFile = (f) => (f.type && f.type.startsWith("image/")) || IMG_EXT_RE.test(f.name || "");
        const isAudioFile = (f) => (f.type && f.type.startsWith("audio/")) || AUD_EXT_RE.test(f.name || "");
        const isJsonFile = (f) => f.type === "application/json" || JSON_EXT_RE.test(f.name || "");

        async function loadImageEntryFromRaw(name, mimeType, rawBytes, enabled = true) {
          const mt = mimeType || inferMimeFromName(name, "image/png");
          const blob = new Blob([rawBytes], { type: mt });
          const url = URL.createObjectURL(blob);
          const img = new Image();
          await new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
            img.src = url;
          });
          return { id: assetIdCounter++, img, url, name, mimeType: mt, rawBytes, enabled };
        }

        async function importSpriteFiles(files) {
          const valid = Array.from(files || []).filter(isImageFile);
          if (valid.length === 0) return 0;
          userTouchedSlots.add("sprites");
          for (const file of valid) {
            const rawBytes = await file.arrayBuffer();
            const entry = await loadImageEntryFromRaw(file.name, file.type, rawBytes, true);
            spriteAssets.push(entry);
          }
          balls.forEach((b) => {
            if (!b.sprite) b.sprite = pickSprite();
          });
          renderSpriteList();
          saveAssetSlotToDB("sprites");
          showToast(`已载入 ${valid.length} 张角色贴图`);
          return valid.length;
        }

        async function importParticleSpriteFiles(files) {
          const valid = Array.from(files || []).filter(isImageFile);
          if (valid.length === 0) return 0;
          userTouchedSlots.add("particleSprites");
          for (const file of valid) {
            const rawBytes = await file.arrayBuffer();
            const entry = await loadImageEntryFromRaw(file.name, file.type, rawBytes, true);
            particleSprites.push(entry);
          }
          config.particlePreset = "custom";
          el("particlePreset").value = "custom";
          renderParticleSpriteList();
          saveAssetSlotToDB("particleSprites");
          scheduleSaveConfig();
          showToast(`已导入 ${valid.length} 张微粒图，已自动切换为自定义微粒`);
          return valid.length;
        }

        async function importBgImageFile(file) {
          if (!file || !isImageFile(file)) {
            showToast("请拖入图片文件（PNG / JPG / WebP）");
            return false;
          }
          userTouchedSlots.add("bgImage");
          const rawBytes = await file.arrayBuffer();
          if (bgImageEntry && bgImageEntry.url) URL.revokeObjectURL(bgImageEntry.url);
          bgImageEntry = await loadImageEntryFromRaw(file.name, file.type, rawBytes, true);
          config.bgMode = "image";
          el("bgMode").value = "image";
          bgCacheKey = "";
          renderBgImageInfo();
          saveAssetSlotToDB("bgImage");
          scheduleSaveConfig();
          showToast(`已载入背景图：${file.name}`);
          return true;
        }

        async function importIntroAudioFile(file) {
          if (!file || !isAudioFile(file)) {
            showToast("请拖入音频文件（WAV / MP3 / OGG / M4A）");
            return false;
          }
          userTouchedSlots.add("introAudio");
          const ctxAudio = getOrCreateAudioContext();
          if (!ctxAudio) {
            showToast("当前浏览器不支持 Web Audio 解码");
            return false;
          }
          try {
            const rawBytes = await file.arrayBuffer();
            const rawBuf = await decodeArrayBuffer(ctxAudio, rawBytes);
            const processed = processAudioBuffer(ctxAudio, rawBuf);
            introAudioEntry = {
              id: assetIdCounter++,
              rawBuffer: rawBuf,
              buffer: processed,
              name: file.name,
              mimeType: file.type || inferMimeFromName(file.name, "audio/wav"),
              rawBytes,
              rawDur: rawBuf.duration,
              dur: processed.duration,
            };
            renderIntroAudioInfo();
            saveAssetSlotToDB("introAudio");
            if (ctxAudio.state !== "running") unlockAudio();
            showToast(`已载入入场音频：${file.name}`);
            return true;
          } catch (_) {
            showToast(`入场音频解码失败（${file.name}），建议转为 WAV/MP3`);
            return false;
          }
        }

        async function importBgmAudioFile(file) {
          if (!file || !isAudioFile(file)) {
            showToast("请拖入音频文件（MP3 / WAV / OGG / M4A）");
            return false;
          }
          userTouchedSlots.add("bgmAudio");
          const ctxAudio = getOrCreateAudioContext();
          if (!ctxAudio) {
            showToast("当前浏览器不支持 Web Audio 解码");
            return false;
          }
          try {
            const rawBytes = await file.arrayBuffer();
            const rawBuf = await decodeArrayBuffer(ctxAudio, rawBytes);
            stopBgm(true);
            bgmAudioEntry = {
              id: assetIdCounter++,
              buffer: rawBuf,
              name: file.name,
              mimeType: file.type || inferMimeFromName(file.name, "audio/mpeg"),
              rawBytes,
              dur: rawBuf.duration,
            };
            renderBgmAudioInfo();
            saveAssetSlotToDB("bgmAudio");
            if (ctxAudio.state !== "running") unlockAudio();
            updateAudioStatusUI();
            showToast(`已载入 BGM：${file.name}（${rawBuf.duration.toFixed(1)}s）`);
            return true;
          } catch (_) {
            showToast(`BGM 解码失败（${file.name}），建议转为 MP3/WAV`);
            return false;
          }
        }

        async function importAudioFilesToPool(files, pool, renderFn, labelName, slotKey) {
          const valid = Array.from(files || []).filter(isAudioFile);
          if (valid.length === 0) return 0;
          userTouchedSlots.add(slotKey);
          const ctxAudio = getOrCreateAudioContext();
          if (!ctxAudio) {
            showToast("当前浏览器不支持 Web Audio 解码");
            return 0;
          }
          let ok = 0;
          const failed = [];
          for (const file of valid) {
            try {
              const rawBytes = await file.arrayBuffer();
              const rawBuf = await decodeArrayBuffer(ctxAudio, rawBytes);
              const processed = processAudioBuffer(ctxAudio, rawBuf);
              pool.push({
                id: assetIdCounter++,
                rawBuffer: rawBuf,
                buffer: processed,
                name: file.name,
                mimeType: file.type || inferMimeFromName(file.name, "audio/wav"),
                rawBytes,
                rawDur: rawBuf.duration,
                dur: processed.duration,
                enabled: true,
              });
              ok++;
            } catch (_) {
              failed.push(file.name);
            }
          }
          renderFn();
          saveAssetSlotToDB(slotKey);
          if (ctxAudio.state !== "running") unlockAudio();
          else updateAudioStatusUI();
          if (failed.length > 0 && ok > 0) {
            showToast(`已载入 ${ok} 个${labelName}；${failed.length} 个解码失败（${failed[0]}）`);
          } else if (failed.length > 0) {
            showToast(`解码失败（${failed[0]}），建议转为 WAV 或 MP3`);
          } else if (ok > 0) {
            showToast(`已载入 ${ok} 个${labelName}（${audioCtx.state === "running" ? "已就绪" : "请点「开启声音」解锁"}）`);
          }
          return ok;
        }

        function importAudioFiles(files) {
          return importAudioFilesToPool(files, audioBuffers, renderAudioList, "碰撞音频", "collisionAudio");
        }

        function importEscapeAudioFiles(files) {
          return importAudioFilesToPool(files, escapeAudioBuffers, renderEscapeAudioList, "逃离音频", "escapeAudio");
        }

        async function importMilestoneImageFiles(files) {
          const valid = Array.from(files || []).filter(isImageFile);
          if (valid.length === 0) return 0;
          userTouchedSlots.add("milestoneImages");
          for (const file of valid) {
            const rawBytes = await file.arrayBuffer();
            milestoneImages.push(await loadImageEntryFromRaw(file.name, file.type, rawBytes, true));
          }
          if (!config.milestoneEnabled) {
            config.milestoneEnabled = true;
            el("chkMilestoneEnabled").checked = true;
            scheduleSaveConfig();
          }
          renderMilestoneImageList();
          saveAssetSlotToDB("milestoneImages");
          showToast(`已导入 ${valid.length} 张彩蛋图片（已自动启用里程碑彩蛋）`);
          return valid.length;
        }

        async function importMilestoneAudioFiles(files) {
          const n = await importAudioFilesToPool(files, milestoneAudioBuffers, renderMilestoneAudioList, "里程碑高光语音", "milestoneAudio");
          if (n > 0 && !config.milestoneEnabled) {
            config.milestoneEnabled = true;
            el("chkMilestoneEnabled").checked = true;
            scheduleSaveConfig();
          }
          return n;
        }

        async function restoreSerializedAssets(assetsMap) {
          if (!assetsMap || typeof assetsMap !== "object") return;
          const ctxAudio = getOrCreateAudioContext();

          const loadImgsInto = async (items, targetArr, renderFn) => {
            if (!Array.isArray(items)) return;
            targetArr.forEach((s) => s.url && URL.revokeObjectURL(s.url));
            targetArr.length = 0;
            for (const it of items) {
              if (!it || !it.dataB64) continue;
              const ab = base64ToArrayBuffer(it.dataB64);
              targetArr.push(await loadImageEntryFromRaw(it.name || "image.png", it.mimeType, ab, it.enabled !== false));
            }
            renderFn();
          };

          const loadAudPoolInto = async (items, targetArr, renderFn) => {
            if (!Array.isArray(items) || !ctxAudio) return;
            targetArr.length = 0;
            for (const it of items) {
              if (!it || !it.dataB64) continue;
              try {
                const ab = base64ToArrayBuffer(it.dataB64);
                const rawBuf = await decodeArrayBuffer(ctxAudio, ab);
                const processed = processAudioBuffer(ctxAudio, rawBuf);
                targetArr.push({
                  id: assetIdCounter++,
                  rawBuffer: rawBuf,
                  buffer: processed,
                  name: it.name || "clip.wav",
                  mimeType: it.mimeType || inferMimeFromName(it.name),
                  rawBytes: ab,
                  rawDur: rawBuf.duration,
                  dur: processed.duration,
                  enabled: it.enabled !== false,
                });
              } catch (_) {}
            }
            renderFn();
          };

          await loadImgsInto(assetsMap.sprites, spriteAssets, renderSpriteList);
          await loadImgsInto(assetsMap.particleSprites, particleSprites, renderParticleSpriteList);
          await loadImgsInto(assetsMap.milestoneImages, milestoneImages, renderMilestoneImageList);

          if (Array.isArray(assetsMap.bgImage) && assetsMap.bgImage[0]?.dataB64) {
            if (bgImageEntry && bgImageEntry.url) URL.revokeObjectURL(bgImageEntry.url);
            const it = assetsMap.bgImage[0];
            bgImageEntry = await loadImageEntryFromRaw(it.name || "bg.png", it.mimeType, base64ToArrayBuffer(it.dataB64), true);
            bgCacheKey = "";
            renderBgImageInfo();
          }
          if (ctxAudio && Array.isArray(assetsMap.introAudio) && assetsMap.introAudio[0]?.dataB64) {
            try {
              const it = assetsMap.introAudio[0];
              const ab = base64ToArrayBuffer(it.dataB64);
              const rawBuf = await decodeArrayBuffer(ctxAudio, ab);
              const processed = processAudioBuffer(ctxAudio, rawBuf);
              introAudioEntry = { id: assetIdCounter++, rawBuffer: rawBuf, buffer: processed, name: it.name || "intro.wav", mimeType: it.mimeType, rawBytes: ab, rawDur: rawBuf.duration, dur: processed.duration };
              renderIntroAudioInfo();
            } catch (_) {}
          }
          if (ctxAudio && Array.isArray(assetsMap.bgmAudio) && assetsMap.bgmAudio[0]?.dataB64) {
            try {
              const it = assetsMap.bgmAudio[0];
              const ab = base64ToArrayBuffer(it.dataB64);
              const rawBuf = await decodeArrayBuffer(ctxAudio, ab);
              stopBgm(true);
              bgmAudioEntry = { id: assetIdCounter++, buffer: rawBuf, name: it.name || "bgm.mp3", mimeType: it.mimeType, rawBytes: ab, dur: rawBuf.duration };
              renderBgmAudioInfo();
            } catch (_) {}
          }
          await loadAudPoolInto(assetsMap.collisionAudio, audioBuffers, renderAudioList);
          await loadAudPoolInto(assetsMap.escapeAudio, escapeAudioBuffers, renderEscapeAudioList);
          await loadAudPoolInto(assetsMap.milestoneAudio, milestoneAudioBuffers, renderMilestoneAudioList);

          ["sprites", "particleSprites", "milestoneImages", "bgImage", "introAudio", "collisionAudio", "escapeAudio", "bgmAudio", "milestoneAudio"].forEach((k) => {
            userTouchedSlots.add(k);
            saveAssetSlotToDB(k);
          });
        }

        async function exportThemePack() {
          const encodeSlot = (slotKey) => getSlotPayloadForStorage(slotKey).map((it) => ({
            name: it.name,
            mimeType: it.mimeType,
            enabled: it.enabled !== false,
            dataB64: arrayBufferToBase64(it.rawBytes),
          }));
          showToast("正在打包完整主题包…");
          const pack = {
            __ringEscapePack: true,
            version: "5.3",
            exportedAt: new Date().toISOString(),
            config: { ...config },
            assets: {
              sprites: encodeSlot("sprites"),
              particleSprites: encodeSlot("particleSprites"),
              milestoneImages: encodeSlot("milestoneImages"),
              bgImage: encodeSlot("bgImage"),
              introAudio: encodeSlot("introAudio"),
              collisionAudio: encodeSlot("collisionAudio"),
              escapeAudio: encodeSlot("escapeAudio"),
              bgmAudio: encodeSlot("bgmAudio"),
              milestoneAudio: encodeSlot("milestoneAudio"),
            },
          };
          const jsonStr = JSON.stringify(pack);
          const blob = new Blob([jsonStr], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `ring-escape-pack-seed${config.seed}.ringpack.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          showToast(`已导出完整主题包（${(blob.size / 1048576).toFixed(2)} MB）`);
        }

        async function importJsonFile(file) {
          if (!file) return false;
          try {
            const rawText = await file.text();
            let parsed = null;
            try { parsed = JSON.parse(rawText); } catch (_) { parsed = null; }
            if (parsed && typeof isLikelySkillJsonObject === "function" && isLikelySkillJsonObject(parsed)) {
              const res = parseAndImportAiSkillJson(rawText);
              showToast(res.ok ? `已导入 ${res.count} 个 AI 技能！可在「选手/技能」装配` : res.error);
              return res.ok;
            }
            if (parsed && parsed.__arenaFighterCard && typeof importFighterCardFile === "function") {
              await importFighterCardFile(file);
              return true;
            }
            if (parsed && Array.isArray(parsed.items) && typeof arenaMap !== "undefined") {
              if (typeof pushArenaUndo === "function") pushArenaUndo();
              arenaMap = parsed;
              arenaTextCache.clear();
              persistArenaMap();
              if (typeof arenaFitEditorView === "function") arenaFitEditorView();
              resetArenaSim(false, { skipAudio: true });
              showToast(`已导入斗蛐蛐地图（${parsed.items.length} 个部件）`);
              return true;
            }
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
              throw new Error("Invalid object");
            }
            const isPack = !!(parsed.__ringEscapePack && parsed.config);
            normalizeConfigObject(isPack ? parsed.config : parsed);
            bgCacheKey = "";
            syncControlsFromConfig();
            if (isPack) {
              showToast("正在还原完整主题包素材…");
              await restoreSerializedAssets(parsed.assets || {});
            } else {
              reprocessAllAudioBuffers();
            }
            saveConfigNow();
            applyCanvasLayout(false);
            resetSim(!config.pauseOnReset);
            showToast(isPack ? "已整套还原完整主题包！" : "已导入参数配置");
            return true;
          } catch (_) {
            showToast("JSON / 主题包格式错误，导入失败");
            return false;
          }
        }

        // Recursively collect files from DataTransfer (supports dropping entire folders)
        async function extractDroppedFiles(dt) {
          if (!dt) return [];
          const items = dt.items ? Array.from(dt.items) : [];
          const entries = items
            .map((it) => (typeof it.webkitGetAsEntry === "function" ? it.webkitGetAsEntry() : null))
            .filter(Boolean);
          if (entries.length === 0) return Array.from(dt.files || []);
          const results = [];
          async function readEntry(entry) {
            if (entry.isFile) {
              await new Promise((resolve) => {
                entry.file((f) => { results.push(f); resolve(); }, () => resolve());
              });
            } else if (entry.isDirectory) {
              const reader = entry.createReader();
              await new Promise((resolve) => {
                const readBatch = () => {
                  reader.readEntries(async (batch) => {
                    if (!batch || batch.length === 0) { resolve(); return; }
                    for (const child of batch) await readEntry(child);
                    readBatch();
                  }, () => resolve());
                };
                readBatch();
              });
            }
          }
          for (const e of entries) await readEntry(e);
          results.sort((a, b) => a.name.localeCompare(b.name, "zh-CN", { numeric: true }));
          return results;
        }

        // Bind dedicated drop zones
        function setupDropZone(zoneId, onFiles) {
          const zone = el(zoneId);
          if (!zone) return;
          let depth = 0;
          zone.addEventListener("dragenter", (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            e.stopPropagation();
            depth++;
            zone.classList.add("drag-over");
            globalOverlay.classList.remove("show");
          });
          zone.addEventListener("dragover", (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "copy";
            zone.classList.add("drag-over");
            globalOverlay.classList.remove("show");
          });
          zone.addEventListener("dragleave", (e) => {
            e.preventDefault();
            e.stopPropagation();
            depth = Math.max(0, depth - 1);
            if (depth === 0) zone.classList.remove("drag-over");
          });
          zone.addEventListener("drop", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            depth = 0;
            globalDragDepth = 0;
            zone.classList.remove("drag-over");
            globalOverlay.classList.remove("show");
            const files = await extractDroppedFiles(e.dataTransfer);
            if (files.length > 0) await onFiles(files);
          });
        }

        const globalOverlay = el("globalDropOverlay");
        let globalDragDepth = 0;

        setupDropZone("dropBgImage", async (files) => {
          const img = files.find(isImageFile);
          if (!img) showToast("未检测到可导入的背景图片");
          else await importBgImageFile(img);
        });
        setupDropZone("dropSprites", async (files) => {
          const n = await importSpriteFiles(files);
          if (n === 0) showToast("未检测到可导入的图片文件");
        });
        setupDropZone("dropIntroAudio", async (files) => {
          const auds = files.filter(isAudioFile);
          if (auds.length === 0) {
            showToast("未检测到音频文件");
            return;
          }
          await importIntroAudioFile(auds[0]);
          if (auds.length > 1) {
            showToast(`已载入入场音频：${auds[0].name}（入场槽仅保留 1 条，逃离/碰撞音频请拖入下方对应虚线框）`);
          }
        });
        setupDropZone("dropAudio", async (files) => {
          const n = await importAudioFiles(files);
          if (n === 0) showToast("未检测到可导入的碰撞音频文件");
        });
        setupDropZone("dropEscapeAudio", async (files) => {
          const n = await importEscapeAudioFiles(files);
          if (n === 0) showToast("未检测到可导入的逃离音频文件");
        });
        setupDropZone("dropBgmAudio", async (files) => {
          const firstAud = files.find(isAudioFile);
          if (!firstAud) showToast("未检测到音频文件");
          else await importBgmAudioFile(firstAud);
        });
        setupDropZone("dropMilestoneImages", async (files) => {
          const n = await importMilestoneImageFiles(files);
          if (n === 0) showToast("未检测到可导入的彩蛋图片");
        });
        setupDropZone("dropMilestoneAudio", async (files) => {
          const n = await importMilestoneAudioFiles(files);
          if (n === 0) showToast("未检测到可导入的高光语音文件");
        });
        setupDropZone("dropParticleSprites", async (files) => {
          const n = await importParticleSpriteFiles(files);
          if (n === 0) showToast("未检测到可导入的微粒图片");
        });
        setupDropZone("dropJson", async (files) => {
          const j = files.find(isJsonFile);
          if (!j) showToast("请拖入 .json 或 .ringpack.json 配置文件");
          else await importJsonFile(j);
        });

        // Global fallback drag-and-drop (anywhere on canvas or page auto-classifies files)
        const resetDragUI = () => {
          globalDragDepth = 0;
          internalChipDrag = null;
          globalOverlay.classList.remove("show");
          document.querySelectorAll(".drop-zone.drag-over").forEach((z) => z.classList.remove("drag-over"));
          document.querySelectorAll(".chip-drag-over").forEach((z) => z.classList.remove("chip-drag-over"));
        };
        window.addEventListener("dragend", resetDragUI);
        window.addEventListener("blur", resetDragUI);
        window.addEventListener("dragenter", (e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          if (typeof isArenaMode === "function" && isArenaMode()) return;
          globalDragDepth++;
          globalOverlay.classList.add("show");
        });
        window.addEventListener("dragover", (e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        });
        window.addEventListener("dragleave", (e) => {
          if (!hasFiles(e)) return;
          globalDragDepth = Math.max(0, globalDragDepth - 1);
          if (globalDragDepth === 0) globalOverlay.classList.remove("show");
        });
        window.addEventListener("drop", async (e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          globalDragDepth = 0;
          globalOverlay.classList.remove("show");
          document.querySelectorAll(".drop-zone.drag-over").forEach((z) => z.classList.remove("drag-over"));
          if (typeof isArenaMode === "function" && isArenaMode()) {
            showToast("请将图片或音频精准拖入右侧对应的虚线框内导入");
            return;
          }
          const files = await extractDroppedFiles(e.dataTransfer);
          if (files.length === 0) return;
          const imgs = files.filter(isImageFile);
          const auds = files.filter(isAudioFile);
          const jsons = files.filter(isJsonFile);
          const parts = [];
          const inArena = typeof isArenaMode === "function" && isArenaMode();
          if (imgs.length > 0) {
            if (inArena && typeof importBatchSpritesToArenaFighters === "function") {
              parts.push(`斗蛐蛐贴图 ${await importBatchSpritesToArenaFighters(imgs)} 张`);
            } else {
              parts.push(`贴图 ${await importSpriteFiles(imgs)} 张`);
            }
          }
          if (auds.length > 0) {
            const introRe = /(入场|开场|intro)/i;
            const escapeRe = /(逃离|脱出|出圈|escape)/i;
            const bgmRe = /(bgm|背景音乐|伴奏)/i;
            const msRe = /(里程碑|高光|突破|milestone)/i;
            const introAuds = [];
            const escapeAuds = [];
            const bgmAuds = [];
            const msAuds = [];
            const collisionAuds = [];
            for (const f of auds) {
              const nm = f.name || "";
              if (introRe.test(nm)) introAuds.push(f);
              else if (escapeRe.test(nm)) escapeAuds.push(f);
              else if (bgmRe.test(nm)) bgmAuds.push(f);
              else if (msRe.test(nm)) msAuds.push(f);
              else collisionAuds.push(f);
            }
            if (introAuds.length > 0 && (await importIntroAudioFile(introAuds[0]))) parts.push("入场音 1 个");
            if (escapeAuds.length > 0) parts.push(`逃离音 ${await importEscapeAudioFiles(escapeAuds)} 个`);
            if (bgmAuds.length > 0 && (await importBgmAudioFile(bgmAuds[0]))) parts.push("BGM 1 首");
            if (msAuds.length > 0) parts.push(`高光音 ${await importMilestoneAudioFiles(msAuds)} 个`);
            if (collisionAuds.length > 0) parts.push(`碰撞音 ${await importAudioFiles(collisionAuds)} 个`);
          }
          if (jsons.length > 0 && (await importJsonFile(jsons[0]))) parts.push("配置/主题包");
          if (parts.length > 0) showToast(`已自动导入：${parts.join(" · ")}`);
          else showToast("未识别到支持的素材（图片 / 音频 / JSON）");
        });

        // Background image upload
        el("inputBgImage").addEventListener("change", async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) await importBgImageFile(f);
        });
        el("btnClearBgImage").addEventListener("click", () => {
          userTouchedSlots.add("bgImage");
          if (bgImageEntry && bgImageEntry.url) URL.revokeObjectURL(bgImageEntry.url);
          bgImageEntry = null;
          bgCacheKey = "";
          if (config.bgMode === "image") {
            config.bgMode = "solid";
            el("bgMode").value = "solid";
          }
          renderBgImageInfo();
          saveAssetSlotToDB("bgImage");
          scheduleSaveConfig();
          showToast("已清除背景图");
        });

        // Sprite upload & visual scale (A4)
        el("inputSprites").addEventListener("change", async (e) => {
          await importSpriteFiles(e.target.files);
          e.target.value = "";
        });
        el("btnClearSprites").addEventListener("click", () => {
          userTouchedSlots.add("sprites");
          spriteAssets.forEach((s) => URL.revokeObjectURL(s.url));
          spriteAssets.length = 0;
          balls.forEach((b) => (b.sprite = null));
          renderSpriteList();
          saveAssetSlotToDB("sprites");
          showToast("已恢复默认粉白圆球");
        });
        function fmtPxMul(val, baseVal) {
          const mul = baseVal > 0 ? val / baseVal : 1;
          return `${mul.toFixed(2)}× (${Math.round(val)}px)`;
        }

        function applyRingRadius(val) {
          config.ringRadius = Math.max(80, Math.min(490, Number(val) || RING_R));
          const rounded = Math.round(config.ringRadius);
          const lbl = fmtPxMul(config.ringRadius, RING_R);
          el("rngRingRadius").value = String(rounded);
          el("valRingRadius").textContent = lbl;
          el("rngRingRadiusQuick").value = String(rounded);
          el("valRingRadiusQuick").textContent = lbl;
          curBaseRingR = config.ringRadius;
          updateRingLayerRadiiAndSpeeds();
          updateRingCorridorHint();
          markRhythmCustom();
        }
        el("rngRingRadius").addEventListener("input", (e) => applyRingRadius(e.target.value));
        el("rngRingRadiusQuick").addEventListener("input", (e) => applyRingRadius(e.target.value));

        function applyBaseRadius(val) {
          config.spriteRadius = Math.max(16, Math.min(140, Number(val) || 58));
          const lbl = fmtPxMul(config.spriteRadius, DEFAULT_CONFIG.spriteRadius);
          el("rngSpriteSize").value = String(config.spriteRadius);
          el("valSpriteSize").textContent = lbl;
          el("rngBaseRadiusQuick").value = String(config.spriteRadius);
          el("valBaseRadiusQuick").textContent = lbl;
          el("valHitboxScale").textContent = `${Number(config.hitboxScale).toFixed(2)}× (${Math.round(getEffectiveHitboxRadius(1))}px)`;
          syncLiveBallRadii();
          updateRingCorridorHint();
          markRhythmCustom();
        }
        el("rngBaseRadiusQuick").addEventListener("input", (e) => applyBaseRadius(e.target.value));

        el("spritePickMode").addEventListener("change", (e) => (config.spritePickMode = e.target.value));
        const applyVisualSkinPreset = (presetKey, label) => {
          const preset = typeof VISUAL_SKIN_PRESETS !== "undefined" ? VISUAL_SKIN_PRESETS[presetKey] : null;
          if (!preset) return;
          Object.assign(config, preset);
          bgCacheKey = "";
          syncControlsFromConfig();
          renderSpriteList();
          saveConfigNow();
          showToast(`已切换画布默认皮肤：${label}`);
        };
        if (el("btnSkinFlatModern")) {
          el("btnSkinFlatModern").addEventListener("click", () => applyVisualSkinPreset("flat_modern", "现代扁平纯色"));
        }
        if (el("btnSkinClassicGloss")) {
          el("btnSkinClassicGloss").addEventListener("click", () => applyVisualSkinPreset("classic_gloss", "旧版高光粉球"));
        }
        if (el("defaultBallSkin")) {
          el("defaultBallSkin").addEventListener("change", (e) => {
            config.defaultBallSkin = e.target.value;
            const cWrap = el("defaultBallColorWrap");
            const bWrap = el("defaultBallBorderWrap");
            if (cWrap) cWrap.style.display = config.defaultBallSkin === "flat_single" ? "" : "none";
            if (bWrap) bWrap.style.display = config.defaultBallSkin === "classic_gloss" ? "none" : "";
            const flatBtn = el("btnSkinFlatModern");
            const classicBtn = el("btnSkinClassicGloss");
            if (flatBtn) flatBtn.classList.toggle("btn-soft", config.defaultBallSkin !== "classic_gloss");
            if (classicBtn) classicBtn.classList.toggle("btn-soft", config.defaultBallSkin === "classic_gloss");
            renderSpriteList();
            scheduleSaveConfig();
          });
        }
        if (el("defaultBallBorder")) {
          el("defaultBallBorder").addEventListener("change", (e) => {
            config.defaultBallBorder = e.target.value;
            scheduleSaveConfig();
          });
        }
        if (el("colorDefaultBall")) {
          el("colorDefaultBall").addEventListener("input", (e) => {
            config.defaultBallColor = e.target.value;
            scheduleSaveConfig();
          });
        }
        el("chkCircleClip").addEventListener("change", (e) => (config.circleClip = e.target.checked));
        el("spriteFitMode").addEventListener("change", (e) => (config.spriteFitMode = e.target.value));
        el("rngSpriteScale").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.spriteScale = v;
          el("valSpriteScale").textContent = `${v.toFixed(2)}×`;
        });
        el("rngHitboxScale").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.hitboxScale = v;
          el("valHitboxScale").textContent = `${v.toFixed(2)}× (${Math.round(getEffectiveHitboxRadius(1))}px)`;
          syncLiveBallRadii();
          updateRingCorridorHint();
          markRhythmCustom();
        });
        el("chkShowHitbox").addEventListener("change", (e) => (config.showHitbox = e.target.checked));

        // Intro audio upload
        el("inputIntroAudio").addEventListener("change", async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) await importIntroAudioFile(file);
        });
        el("btnClearIntroAudio").addEventListener("click", () => {
          userTouchedSlots.add("introAudio");
          introAudioEntry = null;
          introExclusiveUntilMs = 0;
          renderIntroAudioInfo();
          saveAssetSlotToDB("introAudio");
          showToast("已清除入场音频");
        });
        el("introAudioMode").addEventListener("change", (e) => {
          config.introAudioMode = e.target.value;
          if (config.introAudioMode === "on_start" || config.introAudioMode === "first_hit") {
            introExclusiveUntilMs = 0;
          }
        });
        el("rngIntroVol").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.introVolume = v / 100;
          el("valIntroVol").textContent = `${v}%`;
          updateAudioStatusUI();
        });

        // Collision audio upload
        el("inputAudio").addEventListener("change", async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          await importAudioFiles(files);
        });
        el("btnClearAudio").addEventListener("click", () => {
          userTouchedSlots.add("collisionAudio");
          stopAllVoices(0.02);
          audioBuffers.length = 0;
          audioPickCycleIdx = 0;
          lastAudioIdx = -1;
          renderAudioList();
          saveAssetSlotToDB("collisionAudio");
          showToast("已恢复内置合成音效");
        });
        el("btnTestSound").addEventListener("click", async () => {
          const ok = await unlockAudio();
          if (!ok) { showToast("浏览器暂未允许播放声音，请先点击「开启声音」"); return; }
          if (config.volume <= 0 || config.collisionVolume <= 0) { showToast("当前主音量或碰撞音量为 0"); return; }
          triggerSound("wall", 1, { force: true });
        });

        // Escape audio upload
        el("inputEscapeAudio").addEventListener("change", async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          await importEscapeAudioFiles(files);
        });
        el("btnClearEscapeAudio").addEventListener("click", () => {
          userTouchedSlots.add("escapeAudio");
          escapeAudioBuffers.length = 0;
          escapePickCycleIdx = 0;
          lastEscapeIdx = -1;
          renderEscapeAudioList();
          saveAssetSlotToDB("escapeAudio");
          showToast("已恢复内置逃离提示音");
        });
        el("btnTestEscapeSound").addEventListener("click", async () => {
          const ok = await unlockAudio();
          if (!ok) { showToast("浏览器暂未允许播放声音，请先点击「开启声音」"); return; }
          if (config.volume <= 0 || config.escapeVolume <= 0) { showToast("当前主音量或逃离音量为 0"); return; }
          triggerSound("escape", 1, { force: true });
        });

        // BGM controls (B3)
        el("inputBgmAudio").addEventListener("change", async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) await importBgmAudioFile(f);
        });
        el("btnTestBgm").addEventListener("click", async () => {
          const ok = await unlockAudio();
          if (!ok) { showToast("请先点击「开启声音」解锁浏览器音频"); return; }
          if (!bgmAudioEntry) { showToast("请先导入 BGM 音乐文件"); return; }
          if (config.volume <= 0 || config.bgmVolume <= 0) { showToast("当前主音量或 BGM 音量为 0"); return; }
          if (bgmPlaying) {
            pauseBgm();
            el("btnTestBgm").textContent = "试听";
          } else if (startBgm(false, { force: true })) {
            el("btnTestBgm").textContent = "停止试听";
          }
        });
        el("btnClearBgmAudio").addEventListener("click", () => {
          userTouchedSlots.add("bgmAudio");
          stopBgm(true);
          bgmAudioEntry = null;
          el("btnTestBgm").textContent = "试听";
          renderBgmAudioInfo();
          saveAssetSlotToDB("bgmAudio");
          updateAudioStatusUI();
          showToast("已清除 BGM");
        });
        el("chkBgmEnabled").addEventListener("change", (e) => {
          config.bgmEnabled = e.target.checked;
          if (!config.bgmEnabled) pauseBgm();
          else if (running && bgmAudioEntry) startBgm(false);
          updateAudioStatusUI();
        });
        el("chkBgmLoop").addEventListener("change", (e) => {
          config.bgmLoop = e.target.checked;
          if (bgmSourceNode) bgmSourceNode.loop = config.bgmLoop;
        });
        el("rngBgmVol").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.bgmVolume = v / 100;
          el("valBgmVol").textContent = `${v}%`;
          if (bgmGain) bgmGain.gain.value = config.bgmVolume;
          updateAudioStatusUI();
        });
        el("bgmResetMode").addEventListener("change", (e) => (config.bgmResetMode = e.target.value));
        el("chkBgmDucking").addEventListener("change", (e) => (config.bgmDucking = e.target.checked));
        el("rngBgmDuckAmt").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.bgmDuckAmount = v / 100;
          el("valBgmDuckAmt").textContent = `${v}%`;
        });

        // Milestone easter egg (Image + Caption + Audio + Opacity + Motion) (B4, v3.8)
        el("inputMilestoneImages").addEventListener("change", async (e) => {
          await importMilestoneImageFiles(e.target.files);
          e.target.value = "";
        });
        el("btnClearMilestoneImages").addEventListener("click", () => {
          userTouchedSlots.add("milestoneImages");
          milestoneImages.forEach((s) => s.url && URL.revokeObjectURL(s.url));
          milestoneImages.length = 0;
          milestonePreviewIdx = 0;
          renderMilestoneImageList();
          saveAssetSlotToDB("milestoneImages");
          showToast("已清空里程碑彩蛋图片");
        });
        el("inputMilestoneAudio").addEventListener("change", async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          await importMilestoneAudioFiles(files);
        });
        el("chkMilestonePreviewLock").addEventListener("change", (e) => {
          milestonePreviewLock = e.target.checked;
          if (milestonePreviewLock) milestoneBanner = null;
          showToast(milestonePreviewLock ? "已锁定画布对位预览（录制/截图自动隐藏）" : "已关闭对位预览");
        });
        el("btnCycleMilestonePreview").addEventListener("click", () => {
          const targets = parseMilestoneTargets();
          const maxLen = Math.max(
            targets.length || 1,
            milestoneImages.filter((s) => s.enabled !== false).length || 1,
            String(config.milestoneTpl || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean).length || 1,
            milestoneAudioBuffers.filter((a) => a.enabled !== false).length || 1
          );
          milestonePreviewIdx = (milestonePreviewIdx + 1) % maxLen;
          const pTarget = targets.length > 0 ? targets[milestonePreviewIdx % targets.length] : 50;
          if (!milestonePreviewLock) {
            milestonePreviewLock = true;
            el("chkMilestonePreviewLock").checked = true;
          }
          milestoneBanner = null;
          showToast(`预览节点 #${milestonePreviewIdx + 1}（数量 ${pTarget}）`);
        });
        el("btnResetMilestonePos").addEventListener("click", () => {
          config.milestoneOffsetX = 0;
          config.milestoneOffsetY = 0;
          config.milestoneImgRot = 0;
          el("rngMilestoneOffsetX").value = "0";
          el("valMilestoneOffsetX").textContent = "0 px";
          el("rngMilestoneOffsetY").value = "0";
          el("valMilestoneOffsetY").textContent = "0 px";
          el("rngMilestoneImgRot").value = "0";
          el("valMilestoneImgRot").textContent = "0°";
          scheduleSaveConfig();
          showToast("已将彩蛋位置与旋转角度归零");
        });
        el("btnTestMilestone").addEventListener("click", async () => {
          const ok = await unlockAudio();
          const targets = parseMilestoneTargets();
          const pTarget = targets.length > 0 ? targets[milestonePreviewIdx % targets.length] : 50;
          triggerMilestoneEffects(pTarget, { force: true, orderIdx: milestonePreviewIdx, playAudio: ok });
          if (!ok) showToast("已试播彩蛋动画（如需听语音请先点「开启声音」）");
        });
        el("btnClearMilestoneAudio").addEventListener("click", () => {
          userTouchedSlots.add("milestoneAudio");
          milestoneAudioBuffers.length = 0;
          milestoneOrderIdx = 0;
          renderMilestoneAudioList();
          saveAssetSlotToDB("milestoneAudio");
          showToast("已清空里程碑语音");
        });
        el("chkMilestoneEnabled").addEventListener("change", (e) => {
          config.milestoneEnabled = e.target.checked;
          updateAudioStatusUI();
        });
        el("rngMilestoneVol").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.milestoneVolume = v / 100;
          el("valMilestoneVol").textContent = `${v}%`;
        });
        el("txtMilestoneTargets").addEventListener("change", (e) => (config.milestoneTargets = e.target.value));
        el("milestonePickMode").addEventListener("change", (e) => (config.milestonePickMode = e.target.value));
        el("milestoneFx").addEventListener("change", (e) => (config.milestoneFx = e.target.value));
        el("txtMilestoneTpl").addEventListener("input", (e) => (config.milestoneTpl = e.target.value));
        el("milestoneLayer").addEventListener("change", (e) => (config.milestoneLayer = e.target.value === "behind_ring" ? "behind_ring" : "top"));
        el("milestoneLayout").addEventListener("change", (e) => (config.milestoneLayout = e.target.value));
        el("milestonePosPreset").addEventListener("change", (e) => (config.milestonePosPreset = e.target.value));
        el("milestoneImgShape").addEventListener("change", (e) => (config.milestoneImgShape = e.target.value));
        el("rngMilestoneOffsetX").addEventListener("input", (e) => {
          config.milestoneOffsetX = Number(e.target.value);
          el("valMilestoneOffsetX").textContent = `${config.milestoneOffsetX} px`;
        });
        el("rngMilestoneOffsetY").addEventListener("input", (e) => {
          config.milestoneOffsetY = Number(e.target.value);
          el("valMilestoneOffsetY").textContent = `${config.milestoneOffsetY} px`;
        });
        function applyMilestoneImgSize(val) {
          const num = Math.max(20, Math.min(8000, Math.round(Number(val) || 300)));
          config.milestoneImgSize = num;
          el("rngMilestoneImgSize").value = String(Math.max(80, Math.min(2400, num)));
          el("numMilestoneImgSize").value = String(num);
          el("valMilestoneImgSize").textContent = `${num} px`;
        }
        el("rngMilestoneImgSize").addEventListener("input", (e) => applyMilestoneImgSize(e.target.value));
        el("numMilestoneImgSize").addEventListener("change", (e) => applyMilestoneImgSize(e.target.value));
        el("numMilestoneImgSize").addEventListener("input", (e) => {
          const raw = Number(e.target.value);
          if (Number.isFinite(raw) && raw >= 20 && raw <= 8000) {
            config.milestoneImgSize = Math.round(raw);
            el("rngMilestoneImgSize").value = String(Math.max(80, Math.min(2400, config.milestoneImgSize)));
            el("valMilestoneImgSize").textContent = `${config.milestoneImgSize} px`;
          }
        });
        el("rngMilestoneImgRot").addEventListener("input", (e) => {
          config.milestoneImgRot = Number(e.target.value);
          el("valMilestoneImgRot").textContent = `${config.milestoneImgRot}°`;
        });
        el("rngMilestoneTextSize").addEventListener("input", (e) => {
          config.milestoneTextSize = Number(e.target.value);
          el("valMilestoneTextSize").textContent = `${config.milestoneTextSize} px`;
        });
        el("rngMilestoneStrokeWidth").addEventListener("input", (e) => {
          config.milestoneStrokeWidth = Number(e.target.value);
          el("valMilestoneStrokeWidth").textContent = `${config.milestoneStrokeWidth} px`;
        });
        el("colorMilestoneText").addEventListener("input", (e) => (config.milestoneTextColor = e.target.value));
        el("colorMilestoneStroke").addEventListener("input", (e) => (config.milestoneStrokeColor = e.target.value));
        el("colorMilestonePlate").addEventListener("input", (e) => (config.milestonePlateColor = e.target.value));
        el("chkMilestoneShowPlate").addEventListener("change", (e) => (config.milestoneShowPlate = e.target.checked));
        el("rngMilestonePlateOpacity").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.milestonePlateOpacity = v / 100;
          el("valMilestonePlateOpacity").textContent = `${v}%`;
        });
        el("milestoneDurationMode").addEventListener("change", (e) => (config.milestoneDurationMode = e.target.value === "match_audio" ? "match_audio" : "fixed"));
        el("rngMilestoneDuration").addEventListener("input", (e) => {
          config.milestoneDurationSec = Number(e.target.value);
          el("valMilestoneDuration").textContent = `${config.milestoneDurationSec.toFixed(1)} s`;
        });
        el("milestoneAlphaCurve").addEventListener("change", (e) => (config.milestoneAlphaCurve = e.target.value));
        el("rngMilestoneOpacity").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.milestoneOpacity = v / 100;
          el("valMilestoneOpacity").textContent = `${v}%`;
        });
        el("rngMilestoneFadeIn").addEventListener("input", (e) => {
          config.milestoneFadeInSec = Number(e.target.value);
          el("valMilestoneFadeIn").textContent = `${config.milestoneFadeInSec.toFixed(2)} s`;
        });
        el("rngMilestoneFadeOut").addEventListener("input", (e) => {
          config.milestoneFadeOutSec = Number(e.target.value);
          el("valMilestoneFadeOut").textContent = `${config.milestoneFadeOutSec.toFixed(2)} s`;
        });
        el("milestoneAnim").addEventListener("change", (e) => (config.milestoneAnim = e.target.value));
        el("milestoneIdleMotion").addEventListener("change", (e) => (config.milestoneIdleMotion = e.target.value));

        // Gameplay variants & dynamic rings (B5)
        el("gameplayPreset").addEventListener("change", (e) => {
          const key = e.target.value;
          if (key === "custom" || !GAMEPLAY_PRESETS[key]) {
            config.gameplayPreset = "custom";
            return;
          }
          Object.assign(config, GAMEPLAY_PRESETS[key]);
          config.gameplayPreset = key;
          syncControlsFromConfig();
          resetSim(!config.pauseOnReset);
          showToast(`已切换玩法：${e.target.options[e.target.selectedIndex].text.split("·")[0].trim()}`);
        });
        function applyRingLayerGap(val) {
          const num = Math.max(40, Math.min(1000, Math.round(Number(val) || 160)));
          config.ringLayerGap = num;
          el("rngRingLayerGap").value = String(Math.max(60, Math.min(400, num)));
          el("numRingLayerGap").value = String(num);
          el("valRingLayerGap").textContent = `${num} px`;
          markGameplayCustom();
          updateRingLayerRadiiAndSpeeds();
          updateRingCorridorHint();
        }
        function applyGapAngleDeg(val) {
          const num = Math.max(10, Math.min(180, Math.round(Number(val) || 62)));
          config.gapAngleDeg = num;
          curGapAngleDeg = num;
          el("rngGapAngle").value = String(Math.max(15, Math.min(160, num)));
          el("valGapAngle").textContent = `${num}°`;
          el("rngGapAngleQuick").value = String(Math.max(15, Math.min(160, num)));
          el("numGapAngleQuick").value = String(num);
          el("valGapAngleQuick").textContent = `${num}°`;
          markRhythmCustom();
        }
        function applyCameraZoom(val) {
          const num = Math.max(0.15, Math.min(6.0, Number(val) || 1.0));
          config.cameraZoom = num;
          el("rngCameraZoom").value = String(Math.max(0.25, Math.min(3.0, num)));
          el("numCameraZoom").value = num.toFixed(2);
          el("valCameraZoom").textContent = `${num.toFixed(2)}×`;
          const fsZoomBtn = el("btnFsZoomReset");
          if (fsZoomBtn) fsZoomBtn.textContent = `${num.toFixed(2)}×`;
        }

        el("ringLayerCount").addEventListener("change", (e) => {
          config.ringLayerCount = Math.max(1, Math.min(30, Math.round(Number(e.target.value) || 1)));
          e.target.value = String(config.ringLayerCount);
          markGameplayCustom();
          resetSim(!config.pauseOnReset);
          updateRingCorridorHint();
        });
        el("ringLayoutMode").addEventListener("change", (e) => {
          config.ringLayoutMode = e.target.value === "subdivide" ? "subdivide" : "expand";
          markGameplayCustom();
          updateRingLayerRadiiAndSpeeds();
          updateRingCorridorHint();
        });
        el("rngRingLayerGap").addEventListener("input", (e) => applyRingLayerGap(e.target.value));
        el("numRingLayerGap").addEventListener("change", (e) => applyRingLayerGap(e.target.value));
        el("numRingLayerGap").addEventListener("input", (e) => {
          const raw = Number(e.target.value);
          if (Number.isFinite(raw) && raw >= 40 && raw <= 1000) applyRingLayerGap(raw);
        });
        el("rngGapAngleQuick").addEventListener("input", (e) => applyGapAngleDeg(e.target.value));
        el("numGapAngleQuick").addEventListener("change", (e) => applyGapAngleDeg(e.target.value));
        el("numGapAngleQuick").addEventListener("input", (e) => {
          const raw = Number(e.target.value);
          if (Number.isFinite(raw) && raw >= 10 && raw <= 180) applyGapAngleDeg(raw);
        });

        // Relative-motion director camera & CS2-style fullscreen spectator bindings (v3.9–v4.0)
        function markCameraCustom() {
          if (config.cameraPreset !== "custom") {
            config.cameraPreset = "custom";
            const ps = el("cameraPreset");
            if (ps) ps.value = "custom";
          }
        }
        function applyCameraPreset(presetId) {
          const p = typeof CAMERA_PRESETS !== "undefined" ? CAMERA_PRESETS[presetId] : null;
          if (!p) {
            config.cameraPreset = "custom";
            return;
          }
          const prevTarget = config.cameraTarget;
          Object.assign(config, p);
          config.cameraPreset = presetId;
          camManualPinId = 0;
          camFreeMode = false;
          syncControlsFromConfig();
          if (config.cameraEnabled && prevTarget !== config.cameraTarget) {
            if (config.cameraTarget === "centroid") {
              beginCameraSwitch(0, "centroid", !running);
            } else {
              const targetBall = balls.find((x) => !x.escaped) || balls[0];
              if (targetBall) beginCameraSwitch(targetBall.id, "ball", !running);
            }
          }
          updateSpectatorFocusUI();
          scheduleSaveConfig();
          const label = el("cameraPreset").selectedOptions?.[0]?.textContent || presetId;
          showToast(`已套用运镜预设：${label.split("（")[0]}`);
        }
        function releaseManualFocus() {
          if (!config.cameraEnabled) {
            config.cameraEnabled = true;
            el("chkCameraEnabled").checked = true;
            updateSpectatorFocusUI();
            scheduleSaveConfig();
            showToast("已开启智能导播摄像头");
            return;
          }
          if (camFreeMode || camManualPinId > 0) {
            camFreeMode = false;
            camManualPinId = 0;
            if (config.cameraTarget === "centroid") {
              beginCameraSwitch(0, "centroid", !running);
            } else {
              const targetBall = balls.find((x) => !x.escaped) || balls[0];
              if (targetBall) beginCameraSwitch(targetBall.id, "ball", !running);
            }
            updateSpectatorFocusUI();
            showToast("已恢复自动导播跟拍");
          } else {
            showToast("当前正由自动导播跟拍（点击画布小球或 ←/→ 可手动锁定）");
          }
        }

        el("chkCameraEnabled").addEventListener("change", (e) => {
          config.cameraEnabled = e.target.checked;
          if (!config.cameraEnabled) {
            camFreeMode = false;
            camManualPinId = 0;
            camX = ringCx;
            camY = ringCy;
            camRenderZoom = 1.0;
          } else if (balls.length > 0) {
            camTransActive = false;
            camAnchorKind = config.cameraTarget === "centroid" ? "centroid" : "ball";
            if (!balls.some((x) => x.id === camTrackedBallId)) {
              const b0 = balls.find((x) => !x.escaped) || balls[0];
              camTrackedBallId = b0.id;
            }
          }
          updateSpectatorFocusUI();
          showToast(config.cameraEnabled ? "已开启智能导播摄像头" : "已关闭摄像头跟随");
        });
        el("cameraPreset").addEventListener("change", (e) => applyCameraPreset(e.target.value));
        el("rngCameraZoom").addEventListener("input", (e) => applyCameraZoom(e.target.value));
        el("numCameraZoom").addEventListener("change", (e) => applyCameraZoom(e.target.value));
        el("numCameraZoom").addEventListener("input", (e) => {
          const raw = Number(e.target.value);
          if (Number.isFinite(raw) && raw >= 0.15 && raw <= 6.0) applyCameraZoom(raw);
        });
        function applyCameraTargetValue(val, fromFs = false) {
          const valid = ["relay", "leader", "centroid", "ob_tour", "first"];
          config.cameraTarget = valid.includes(val) ? val : "relay";
          el("cameraTarget").value = config.cameraTarget;
          const fsSel = el("fsCameraTarget");
          if (fsSel) fsSel.value = config.cameraTarget;
          const onEscRow = el("cameraOnEscapeRow");
          if (onEscRow) onEscRow.style.display = config.cameraTarget === "first" ? "" : "none";
          markCameraCustom();
          camManualPinId = 0;
          if (config.cameraEnabled) {
            if (config.cameraTarget === "centroid") {
              beginCameraSwitch(0, "centroid", !running);
            } else if (config.cameraTarget === "first" && balls.length > 0) {
              beginCameraSwitch(balls[0].id, "ball", !running);
            } else {
              const targetBall = balls.find((x) => !x.escaped) || balls[0];
              if (targetBall) beginCameraSwitch(targetBall.id, "ball", !running);
            }
          } else if (fromFs) {
            config.cameraEnabled = true;
            el("chkCameraEnabled").checked = true;
          }
          updateSpectatorFocusUI();
          scheduleSaveConfig();
        }
        el("cameraTarget").addEventListener("change", (e) => applyCameraTargetValue(e.target.value, false));
        el("fsCameraTarget").addEventListener("change", (e) => applyCameraTargetValue(e.target.value, true));
        el("cameraAllEscaped").addEventListener("change", (e) => {
          config.cameraAllEscaped = e.target.value === "return_center" ? "return_center" : "follow_last";
          markCameraCustom();
        });
        el("cameraOnEscape").addEventListener("change", (e) => {
          config.cameraOnEscape = e.target.value;
          markCameraCustom();
        });
        el("rngCameraSwitchSec").addEventListener("input", (e) => {
          const v = Math.max(0.1, Math.min(2.0, Number(e.target.value) || 0.65));
          config.cameraSwitchSec = v;
          el("valCameraSwitchSec").textContent = `${v.toFixed(2)} s`;
          markCameraCustom();
        });
        el("rngCameraSwitchArc").addEventListener("input", (e) => {
          const v = Math.max(0, Math.min(45, Number(e.target.value) || 0));
          config.cameraSwitchArc = v;
          el("valCameraSwitchArc").textContent = `${v}%`;
          markCameraCustom();
        });
        el("rngCameraSmooth").addEventListener("input", (e) => {
          const v = Math.max(0, Math.min(95, Number(e.target.value) || 0));
          config.cameraSmooth = v;
          el("valCameraSmooth").textContent = v === 0 ? "0%（锁死）" : `${v}%`;
          markCameraCustom();
        });
        el("rngCameraHoldSec").addEventListener("input", (e) => {
          const v = Math.max(0.5, Math.min(10.0, Number(e.target.value) || 2.4));
          config.cameraHoldSec = v;
          el("valCameraHoldSec").textContent = `${v.toFixed(1)} s`;
          markCameraCustom();
        });
        el("chkCameraAutoZoom").addEventListener("change", (e) => {
          config.cameraAutoZoom = e.target.checked;
          markCameraCustom();
        });
        el("cameraReticleMode").addEventListener("change", (e) => {
          config.cameraReticleMode = ["preview_only", "always", "off"].includes(e.target.value) ? e.target.value : "preview_only";
        });
        el("cameraWheelMode").addEventListener("change", (e) => {
          config.cameraWheelMode = e.target.value === "switch_ball" ? "switch_ball" : "zoom";
        });
        el("chkCameraWorldBg").addEventListener("change", (e) => (config.cameraWorldBg = e.target.checked));
        el("chkCameraGrid").addEventListener("change", (e) => (config.cameraGrid = e.target.checked));

        // Fullscreen spectator & true video-player 2s idle auto-hiding bottom HUD dock (v4.0–v5.0)
        const fsDock = el("fsHudDock");
        function setFsDockAwake(awake) {
          if (!fsDock) return;
          fsDock.classList.toggle("awake", !!awake);
        }
        function updateFsPinBtnUI() {
          const pinBtn = el("btnFsPinDock");
          if (!pinBtn) return;
          pinBtn.classList.toggle("pinned", !!fsHudPinned);
          pinBtn.textContent = fsHudPinned ? "📌 常驻" : "📌 自动";
        }
        function wakeFsHud(ms = 2000) {
          if (!isFullscreenActive()) return;
          fsHudWakeUntil = performance.now() + ms;
          setFsDockAwake(true);
          canvasWrap.classList.remove("fs-cursor-hidden");
          clearTimeout(fsHudHideTimer);
          if (fsHudPinned) return;
          fsHudHideTimer = setTimeout(() => {
            if (!isFullscreenActive()) return;
            if (fsHudPinned || isScrubbing || fsPtrDownInDock || document.activeElement === el("fsCameraTarget")) {
              wakeFsHud(1500);
              return;
            }
            if (performance.now() >= fsHudWakeUntil - 20) {
              setFsDockAwake(false);
              canvasWrap.classList.add("fs-cursor-hidden");
            }
          }, ms + 25);
        }
        function syncFullscreenBtnUI() {
          if (document.fullscreenElement === canvasWrap || document.webkitFullscreenElement === canvasWrap) {
            if (isTheaterFallbackFs) {
              isTheaterFallbackFs = false;
              canvasWrap.classList.remove("theater-fullscreen");
            }
          }
          document.body.classList.toggle("theater-fs-active", !!isTheaterFallbackFs);
          const active = isFullscreenActive();
          const b1 = el("btnFullscreen");
          const b2 = el("btnCameraFullscreen2");
          if (b1) b1.textContent = active ? "✕ 退出全屏" : "⛶ 全屏观战";
          if (b2) b2.textContent = active ? "✕ 退出全屏" : "⛶ 全屏观战";
          updateSpectatorFocusUI();
          updateFsPinBtnUI();
          if (active) {
            lastFsPtrX = -999;
            lastFsPtrY = -999;
            wakeFsHud(2200);
          } else {
            fsHudHovering = false;
            fsPtrDownInDock = false;
            clearTimeout(fsHudHideTimer);
            setFsDockAwake(false);
            canvasWrap.classList.remove("fs-cursor-hidden");
          }
        }
        async function setFullscreenSpectator(wantFs) {
          if (wantFs) {
            if (isFullscreenActive()) return;
            const nativeAllowed = document.fullscreenEnabled !== false && document.webkitFullscreenEnabled !== false;
            let enteredNative = false;
            if (nativeAllowed && (canvasWrap.requestFullscreen || canvasWrap.webkitRequestFullscreen)) {
              try {
                const req = canvasWrap.requestFullscreen
                  ? canvasWrap.requestFullscreen()
                  : canvasWrap.webkitRequestFullscreen();
                if (req && typeof req.then === "function") {
                  await Promise.race([
                    req.catch(() => "err"),
                    new Promise((resolve) => setTimeout(() => resolve("timeout"), 220)),
                  ]);
                }
                enteredNative = !!(document.fullscreenElement === canvasWrap || document.webkitFullscreenElement === canvasWrap);
              } catch (_) {
                enteredNative = false;
              }
            }
            if (!enteredNative) {
              isTheaterFallbackFs = true;
              canvasWrap.classList.add("theater-fullscreen");
            }
            syncFullscreenBtnUI();
            showToast(enteredNative
              ? "已进入全屏观战 · 鼠标移至底部呼出进度条 · 按 Esc/F 退出"
              : "已进入剧场全屏观战 · 鼠标移至底部呼出进度条 · 按 Esc/F 退出");
          } else {
            if (isTheaterFallbackFs) {
              isTheaterFallbackFs = false;
              canvasWrap.classList.remove("theater-fullscreen");
            }
            try {
              if (document.fullscreenElement) await document.exitFullscreen();
              else if (document.webkitFullscreenElement) await document.webkitExitFullscreen();
            } catch (_) {}
            syncFullscreenBtnUI();
          }
        }
        function toggleFullscreenSpectator() {
          setFullscreenSpectator(!isFullscreenActive());
        }
        document.addEventListener("fullscreenchange", syncFullscreenBtnUI);
        document.addEventListener("webkitfullscreenchange", syncFullscreenBtnUI);

        el("btnFullscreen").addEventListener("click", toggleFullscreenSpectator);
        el("btnCameraFullscreen2").addEventListener("click", toggleFullscreenSpectator);
        el("btnFsPinDock").addEventListener("click", () => {
          fsHudPinned = !fsHudPinned;
          updateFsPinBtnUI();
          if (fsHudPinned) {
            setFsDockAwake(true);
            clearTimeout(fsHudHideTimer);
            canvasWrap.classList.remove("fs-cursor-hidden");
            showToast("控制台已锁定常驻（再次点击恢复 2 秒自动隐藏）");
          } else {
            wakeFsHud(2000);
            showToast("已恢复 2 秒无操作自动隐藏");
          }
        });
        el("btnFsExit").addEventListener("click", () => setFullscreenSpectator(false));
        el("btnFsPlayPause").addEventListener("click", () => el("btnPlayPause").click());
        el("btnFsReset").addEventListener("click", () => el("btnReset").click());
        el("btnStagePrevBall").addEventListener("click", () => {
          const p = cycleSpectatorBall(-1);
          if (p) showToast(`已锁定观战 #${p.id}`);
        });
        el("btnStageNextBall").addEventListener("click", () => {
          const p = cycleSpectatorBall(1);
          if (p) showToast(`已锁定观战 #${p.id}`);
        });
        el("btnFsPrevBall").addEventListener("click", () => {
          const p = cycleSpectatorBall(-1);
          if (p) wakeFsHud(2000);
        });
        el("btnFsNextBall").addEventListener("click", () => {
          const p = cycleSpectatorBall(1);
          if (p) wakeFsHud(2000);
        });
        el("stageFocusBadge").addEventListener("click", releaseManualFocus);
        el("fsFocusLabel").addEventListener("click", releaseManualFocus);
        el("btnFreeCamReset").addEventListener("click", (e) => {
          e.stopPropagation();
          releaseManualFocus();
        });
        el("btnFsZoomOut").addEventListener("click", () => {
          if (!config.cameraEnabled) { config.cameraEnabled = true; el("chkCameraEnabled").checked = true; updateSpectatorFocusUI(); }
          applyCameraZoom((Number(config.cameraZoom) || 1) / 1.2);
          scheduleSaveConfig();
        });
        el("btnFsZoomIn").addEventListener("click", () => {
          if (!config.cameraEnabled) { config.cameraEnabled = true; el("chkCameraEnabled").checked = true; updateSpectatorFocusUI(); }
          applyCameraZoom((Number(config.cameraZoom) || 1) * 1.2);
          scheduleSaveConfig();
        });
        el("btnFsZoomReset").addEventListener("click", () => {
          applyCameraZoom(1.0);
          scheduleSaveConfig();
        });

        if (fsDock) {
          fsDock.addEventListener("pointerdown", () => {
            fsPtrDownInDock = true;
            wakeFsHud(2500);
          });
          ["click", "input", "change"].forEach((evt) => {
            fsDock.addEventListener(evt, () => wakeFsHud(2000));
          });
          fsDock.addEventListener("pointermove", (e) => {
            if (!isFullscreenActive()) return;
            if (Math.hypot(e.clientX - lastFsPtrX, e.clientY - lastFsPtrY) >= 2.5) {
              lastFsPtrX = e.clientX;
              lastFsPtrY = e.clientY;
              wakeFsHud(2000);
            }
          });
        }
        window.addEventListener("pointerup", () => {
          if (fsPtrDownInDock) {
            fsPtrDownInDock = false;
            if (isFullscreenActive()) wakeFsHud(2000);
          }
        });
        window.addEventListener("pointercancel", () => { fsPtrDownInDock = false; });

        // CS2-style canvas pointer & wheel interaction (click ball to lock, drag to free-pan, wheel zoom/cycle)
        let canvasPtr = null; // { id, startX, startY, lastX, lastY, moved }
        let lastWheelCycleMs = 0;

        canvasWrap.addEventListener("selectstart", (e) => {
          if (!e.target.closest("input, select, textarea")) e.preventDefault();
        });

        canvasWrap.addEventListener("pointerdown", (e) => {
          if (e.target.closest("#fsHudDock") || e.target.closest("#btnFreeCamReset")) return;
          if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
          canvasPtr = {
            id: e.pointerId,
            button: e.button,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
          };
          if (config.cameraEnabled || isFullscreenActive()) {
            canvasWrap.classList.add("spectator-grabbing");
            document.body.classList.add("spectator-dragging");
          }
          try { canvasWrap.setPointerCapture(e.pointerId); } catch (_) {}
        });

        canvasWrap.addEventListener("pointermove", (e) => {
          if (isFullscreenActive()) {
            if (Math.hypot(e.clientX - lastFsPtrX, e.clientY - lastFsPtrY) >= 2.5) {
              lastFsPtrX = e.clientX;
              lastFsPtrY = e.clientY;
              wakeFsHud(2000);
            }
          }
          if (!canvasPtr || canvasPtr.id !== e.pointerId) return;
          const totalDist = Math.hypot(e.clientX - canvasPtr.startX, e.clientY - canvasPtr.startY);
          const dxPx = e.clientX - canvasPtr.lastX;
          const dyPx = e.clientY - canvasPtr.lastY;
          canvasPtr.lastX = e.clientX;
          canvasPtr.lastY = e.clientY;

          if (!canvasPtr.moved && totalDist >= 7 && (config.cameraEnabled || isFullscreenActive())) {
            canvasPtr.moved = true;
            if (!config.cameraEnabled) {
              config.cameraEnabled = true;
              el("chkCameraEnabled").checked = true;
            }
            if (!camFreeMode) {
              camFreeMode = true;
              camFreeX = camX;
              camFreeY = camY;
              camTransActive = false;
              updateSpectatorFocusUI();
            }
          }
          if (canvasPtr.moved && camFreeMode) {
            const rect = canvas.getBoundingClientRect();
            const scaleToLogical = rect.width > 0 ? LOGICAL_W / rect.width : 1;
            const z = Math.max(0.15, camRenderZoom || 1);
            camFreeX -= (dxPx * scaleToLogical) / z;
            camFreeY -= (dyPx * scaleToLogical) / z;
          }
        });

        const finishCanvasPtr = (e) => {
          if (!canvasPtr || canvasPtr.id !== e.pointerId) return;
          const ptr = canvasPtr;
          canvasPtr = null;
          canvasWrap.classList.remove("spectator-grabbing");
          document.body.classList.remove("spectator-dragging");
          try { canvasWrap.releasePointerCapture(e.pointerId); } catch (_) {}

          if (!ptr.moved && ptr.button === 0 && !e.target.closest("#fsHudDock") && !e.target.closest("#btnFreeCamReset")) {
            const wPos = screenToWorld(e.clientX, e.clientY);
            const hit = pickBallAtWorldPos(wPos.x, wPos.y);
            if (hit) {
              if (!config.cameraEnabled) {
                config.cameraEnabled = true;
                el("chkCameraEnabled").checked = true;
              }
              if (config.cameraTarget === "centroid") {
                config.cameraTarget = "relay";
                el("cameraTarget").value = "relay";
                const fsSel = el("fsCameraTarget");
                if (fsSel) fsSel.value = "relay";
                markCameraCustom();
              }
              camManualPinId = hit.id;
              beginCameraSwitch(hit.id, "ball", !running);
              updateSpectatorFocusUI();
              scheduleSaveConfig();
              showToast(`已锁定观战 #${hit.id}`);
            }
          }
        };
        canvasWrap.addEventListener("pointerup", finishCanvasPtr);
        canvasWrap.addEventListener("pointercancel", finishCanvasPtr);

        canvasWrap.addEventListener("dblclick", (e) => {
          if (e.target.closest("#fsHudDock") || e.target.closest("#btnFreeCamReset")) return;
          if (camFreeMode || camManualPinId > 0) {
            releaseManualFocus();
          }
        });

        canvasWrap.addEventListener("wheel", (e) => {
          if (e.target.closest("#fsHudDock")) return;
          if (!config.cameraEnabled && !isFullscreenActive()) return;
          e.preventDefault();
          const useSwitch = !e.ctrlKey && config.cameraWheelMode === "switch_ball";
          if (useSwitch) {
            const now = performance.now();
            if (now - lastWheelCycleMs < 90) return;
            lastWheelCycleMs = now;
            const pick = cycleSpectatorBall(e.deltaY > 0 ? 1 : -1);
            if (pick) showToast(`已锁定观战 #${pick.id}`);
          } else {
            if (!config.cameraEnabled) {
              config.cameraEnabled = true;
              el("chkCameraEnabled").checked = true;
              updateSpectatorFocusUI();
            }
            const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
            applyCameraZoom((Number(config.cameraZoom) || 1) * factor);
            scheduleSaveConfig();
          }
        }, { passive: false });
        el("ringGapCount").addEventListener("change", (e) => {
          config.ringGapCount = Number(e.target.value) || 1;
          markGameplayCustom();
          resetSim(!config.pauseOnReset);
        });
        el("multiRingSpawnRule").addEventListener("change", (e) => {
          config.multiRingSpawnRule = e.target.value;
          markGameplayCustom();
        });
        el("rngLayerPhase").addEventListener("input", (e) => {
          config.layerPhaseDeg = Number(e.target.value);
          el("valLayerPhase").textContent = `${config.layerPhaseDeg}°`;
          markGameplayCustom();
          if (simTime === 0) initRingLayers();
        });
        el("chkLayerAltDir").addEventListener("change", (e) => {
          config.layerAltDir = e.target.checked;
          markGameplayCustom();
          updateRingLayerRadiiAndSpeeds();
        });
        el("rngLayerSpeedMul").addEventListener("input", (e) => {
          config.layerSpeedMul = Number(e.target.value);
          el("valLayerSpeedMul").textContent = `${config.layerSpeedMul.toFixed(2)}×`;
          markGameplayCustom();
          updateRingLayerRadiiAndSpeeds();
        });
        el("rngDynSpeedStep").addEventListener("input", (e) => {
          config.dynSpeedStep = Number(e.target.value);
          el("valDynSpeedStep").textContent = `${config.dynSpeedStep}°/s`;
          markGameplayCustom();
        });
        el("rngDynGapStep").addEventListener("input", (e) => {
          config.dynGapStep = Number(e.target.value);
          el("valDynGapStep").textContent = `${config.dynGapStep}°`;
          markGameplayCustom();
        });
        el("rngDynRadiusStep").addEventListener("input", (e) => {
          config.dynRadiusStep = Number(e.target.value);
          el("valDynRadiusStep").textContent = `${config.dynRadiusStep} px`;
          markGameplayCustom();
        });
        el("chkDynReverse").addEventListener("change", (e) => {
          config.dynReverseOnEscape = e.target.checked;
          markGameplayCustom();
        });
        el("ballSizeMode").addEventListener("change", (e) => {
          config.ballSizeMode = e.target.value;
          markGameplayCustom();
          resetSim(!config.pauseOnReset);
        });
        el("rngBallShrink").addEventListener("input", (e) => {
          config.ballShrinkPct = Number(e.target.value);
          el("valBallShrink").textContent = `${config.ballShrinkPct.toFixed(1)}%`;
          markGameplayCustom();
        });

        // Ring visual FX (B1)
        el("ringStyle").addEventListener("change", (e) => (config.ringStyle = e.target.value));
        el("chkRingEscapeFx").addEventListener("change", (e) => (config.ringEscapeFx = e.target.checked));
        el("chkRingGlow").addEventListener("change", (e) => (config.ringGlow = e.target.checked));
        el("rngRingGlowSize").addEventListener("input", (e) => {
          config.ringGlowSize = Number(e.target.value);
          el("valRingGlowSize").textContent = fmtPxMul(config.ringGlowSize, DEFAULT_CONFIG.ringGlowSize);
        });

        // Behavior & end rules
        const onClassicMotionModeChange = (val) => {
          config.motionMode = ["upright", "rotate", "squash", "both"].includes(val) ? val : "both";
          if (el("motionMode")) el("motionMode").value = config.motionMode;
          if (el("motionModeQuick")) el("motionModeQuick").value = config.motionMode;
          if (config.motionMode === "upright" || config.motionMode === "squash") {
            balls.forEach((b) => { b.angle = 0; b.prevAngle = 0; b.angVel = 0; });
          }
          if (config.motionMode === "upright" || config.motionMode === "rotate") {
            balls.forEach((b) => { b.squashAmt = 0; b.prevSquashAmt = 0; b.squashVel = 0; });
          }
          if (typeof scheduleSaveConfig === "function") scheduleSaveConfig();
          if (!running && typeof render === "function") render(1);
        };
        el("motionMode").addEventListener("change", (e) => onClassicMotionModeChange(e.target.value));
        if (el("motionModeQuick")) el("motionModeQuick").addEventListener("change", (e) => onClassicMotionModeChange(e.target.value));
        el("endMode").addEventListener("change", (e) => { config.endMode = e.target.value; markRhythmCustom(); });
        el("countThreshold").addEventListener("change", (e) => { config.countThreshold = Math.max(5, Math.min(300, Number(e.target.value) || 49)); markRhythmCustom(); });
        el("timeThreshold").addEventListener("change", (e) => { config.timeThreshold = Math.max(3, Number(e.target.value) || 12.5); markRhythmCustom(); });
        el("safetyMax").addEventListener("change", (e) => { config.safetyMax = Math.max(20, Math.min(300, Number(e.target.value) || 120)); markRhythmCustom(); });
        el("spawnCount").addEventListener("change", (e) => { config.spawnCount = Math.max(1, Math.min(6, Number(e.target.value) || 2)); markRhythmCustom(); });
        el("chkTrail").addEventListener("change", (e) => (config.trail = e.target.checked));
        el("trailPreset").addEventListener("change", (e) => (config.trailPreset = e.target.value));
        el("colorTrail").addEventListener("input", (e) => (config.trailColor = e.target.value));
        el("rngTrailLen").addEventListener("input", (e) => { config.trailLen = Number(e.target.value); el("valTrailLen").textContent = String(config.trailLen); });
        el("chkStars").addEventListener("change", (e) => (config.stars = e.target.checked));
        el("particlePreset").addEventListener("change", (e) => (config.particlePreset = e.target.value));
        el("colorParticle").addEventListener("input", (e) => (config.particleColor = e.target.value));
        el("rngParticleCount").addEventListener("input", (e) => { config.particleCount = Number(e.target.value); el("valParticleCount").textContent = String(config.particleCount); });
        el("inputParticleSprites").addEventListener("change", async (e) => { await importParticleSpriteFiles(e.target.files); e.target.value = ""; });
        el("btnClearParticleSprites").addEventListener("click", () => {
          userTouchedSlots.add("particleSprites");
          particleSprites.forEach((s) => URL.revokeObjectURL(s.url));
          particleSprites.length = 0;
          if (config.particlePreset === "custom") { config.particlePreset = DEFAULT_CONFIG.particlePreset; el("particlePreset").value = DEFAULT_CONFIG.particlePreset; }
          renderParticleSpriteList();
          saveAssetSlotToDB("particleSprites");
          showToast("已清空自定义微粒图");
        });
        el("chkPauseOnReset").addEventListener("change", (e) => (config.pauseOnReset = e.target.checked));
        el("chkOuterCollision").addEventListener("change", (e) => (config.outerRingCollision = e.target.checked));

        // Collision audio settings
        el("collisionAudioMode").addEventListener("change", (e) => { config.collisionAudioMode = e.target.value; markRhythmCustom(); updateAudioStatusUI(); });
        el("rngCooldown").addEventListener("input", (e) => { config.cooldownMs = Number(e.target.value); el("valCooldown").textContent = `${config.cooldownMs} ms`; markRhythmCustom(); });
        el("rngCollisionVol").addEventListener("input", (e) => { const v = Number(e.target.value); config.collisionVolume = v / 100; el("valCollisionVol").textContent = `${v}%`; });
        el("rngPolyphony").addEventListener("input", (e) => { config.polyphony = Number(e.target.value); el("valPolyphony").textContent = String(config.polyphony); });
        el("audioPickMode").addEventListener("change", (e) => (config.audioPickMode = e.target.value));
        el("audioMaxDur").addEventListener("change", (e) => (config.audioMaxDur = Number(e.target.value) || 0));
        el("chkPitchJitter").addEventListener("change", (e) => (config.pitchJitter = e.target.checked));

        // Escape audio settings
        el("chkEscapeAudioEnabled").addEventListener("change", (e) => { config.escapeAudioEnabled = e.target.checked; markRhythmCustom(); updateAudioStatusUI(); });
        el("escapeFallbackMode").addEventListener("change", (e) => { config.escapeFallbackMode = e.target.value === "collision" ? "collision" : "synth"; renderEscapeAudioList(); });
        el("rngEscapeCooldown").addEventListener("input", (e) => { config.escapeCooldownMs = Number(e.target.value); el("valEscapeCooldown").textContent = `${config.escapeCooldownMs} ms`; });
        el("rngEscapeVol").addEventListener("input", (e) => { const v = Number(e.target.value); config.escapeVolume = v / 100; el("valEscapeVol").textContent = `${v}%`; });
        el("rngEscapePolyphony").addEventListener("input", (e) => { config.escapePolyphony = Number(e.target.value); el("valEscapePolyphony").textContent = String(config.escapePolyphony); });
        el("escapePickMode").addEventListener("change", (e) => (config.escapePickMode = e.target.value));
        el("escapeMaxDur").addEventListener("change", (e) => (config.escapeMaxDur = Number(e.target.value) || 0));
        el("chkEscapePitchJitter").addEventListener("change", (e) => (config.escapePitchJitter = e.target.checked));

        // Global audio settings
        el("rngVolume").addEventListener("input", (e) => {
          const v = Number(e.target.value);
          config.volume = v / 100;
          el("valVolume").textContent = `${v}%`;
          if (masterGain) masterGain.gain.value = config.volume;
          updateAudioStatusUI();
        });
        el("audioOverflowMode").addEventListener("change", (e) => (config.audioOverflowMode = e.target.value === "steal_oldest" ? "steal_oldest" : "drop_new"));
        el("chkAutoTrim").addEventListener("change", (e) => {
          config.audioAutoTrim = e.target.checked;
          reprocessAllAudioBuffers();
          if (typeof reprocessAllFighterAudioBuffers === "function") reprocessAllFighterAudioBuffers();
        });
        el("chkAutoNorm").addEventListener("change", (e) => {
          config.audioAutoNorm = e.target.checked;
          reprocessAllAudioBuffers();
          if (typeof reprocessAllFighterAudioBuffers === "function") reprocessAllFighterAudioBuffers();
        });
        el("chkLimiter").addEventListener("change", (e) => { config.limiter = e.target.checked; reconnectAudioGraph(); });

        // Physics & Seed (strictly classic mode — never clobbers Cyber Arena seed/physics!)
        el("physicsFeelPreset").addEventListener("change", (e) => {
          const p = typeof PHYSICS_FEEL_PRESETS !== "undefined" ? PHYSICS_FEEL_PRESETS[e.target.value] : null;
          if (!p) { config.physicsFeelPreset = "custom"; return; }
          Object.assign(config, p);
          config.physicsFeelPreset = e.target.value;
          syncControlsFromConfig();
          scheduleSaveConfig();
          showToast(`已切换物理手感：${e.target.selectedOptions[0].textContent.split("（")[0]}`);
        });
        el("hitboxMode").addEventListener("change", (e) => {
          config.hitboxMode = ["circle", "auto_contour", "auto_capsule", "auto_rect"].includes(e.target.value) ? e.target.value : "circle";
          if (el("arenaHitboxMode")) el("arenaHitboxMode").value = config.hitboxMode;
          spriteHitboxCache.clear();
          scheduleSaveConfig();
        });
        el("chkConstantSpeed").addEventListener("change", (e) => {
          config.constantSpeedEnabled = e.target.checked;
          config.physicsFeelPreset = "custom";
          if (el("physicsFeelPreset")) el("physicsFeelPreset").value = "custom";
        });
        el("rngConstantSpeed").addEventListener("input", (e) => {
          config.constantSpeedVal = Number(e.target.value) || 560;
          el("valConstantSpeed").textContent = String(config.constantSpeedVal);
        });
        el("rngLinearDamping").addEventListener("input", (e) => {
          config.linearDamping = Number(e.target.value) || 0;
          el("valLinearDamping").textContent = config.linearDamping.toFixed(2);
        });
        el("seedInput").addEventListener("change", (e) => {
          config.seed = Number(e.target.value) || 0;
          syncSeedPresetUI();
          markRhythmCustom();
          resetSim(!config.pauseOnReset);
        });
        el("btnRandSeed").addEventListener("click", () => {
          config.seed = Math.floor(Math.random() * 99999);
          el("seedInput").value = String(config.seed);
          syncSeedPresetUI();
          markRhythmCustom();
          resetSim(!config.pauseOnReset);
          showToast(`已切换种子：${config.seed}`);
        });

        const rangeBindings = [
          ["rngGravity", "valGravity", "gravity", (v) => String(v)],
          ["rngBounce", "valBounce", "bounce", (v) => Number(v).toFixed(2)],
          ["rngRingSpeed", "valRingSpeed", "ringSpeedDeg", (v) => `${v}°/s`],
          ["rngGapAngle", "valGapAngle", "gapAngleDeg", (v) => `${v}°`],
          ["rngInitGap", "valInitGap", "initGapDeg", (v) => `${v}°`],
          ["rngSpriteSize", "valSpriteSize", "spriteRadius", (v) => fmtPxMul(v, DEFAULT_CONFIG.spriteRadius)],
          ["rngRingWidth", "valRingWidth", "ringWidth", (v) => fmtPxMul(v, DEFAULT_CONFIG.ringWidth)],
        ];
        rangeBindings.forEach(([id, labelId, key, fmt]) => {
          el(id).addEventListener("input", (e) => {
            const val = Number(e.target.value);
            config[key] = val;
            el(labelId).textContent = fmt(val);
            if (key === "gapAngleDeg") applyGapAngleDeg(val);
            if (key === "ringSpeedDeg") { curSpeedMag = Math.abs(val); curSpeedSign = val < 0 ? -1 : 1; updateRingLayerRadiiAndSpeeds(); }
            if (key === "initGapDeg" && simTime === 0 && introHoldRemaining === 0) initRingLayers();
            if (key === "spriteRadius") applyBaseRadius(val);
            if (key === "ringWidth") updateRingCorridorHint();
            markRhythmCustom();
          });
        });

        // Timeline scrubber & playback speed (v3.5–v4.0)
        const endScrub = () => {
          if (isScrubbing) {
            isScrubbing = false;
            updateScrubberUI();
          }
        };
        const bindScrubber = (scrubberEl) => {
          if (!scrubberEl) return;
          scrubberEl.addEventListener("pointerdown", () => { isScrubbing = true; });
          scrubberEl.addEventListener("input", (e) => {
            isScrubbing = true;
            seekSimTo(Number(e.target.value));
          });
          scrubberEl.addEventListener("change", endScrub);
          scrubberEl.addEventListener("pointerup", endScrub);
        };
        bindScrubber(el("simScrubber"));
        bindScrubber(el("fsScrubber"));
        window.addEventListener("pointerup", endScrub);
        window.addEventListener("pointercancel", endScrub);
        window.addEventListener("blur", endScrub);

        function setPlaybackSpeed(sp) {
          playbackSpeed = sp;
          document.querySelectorAll(".speed-btn, .fs-speed-btn").forEach((b) => {
            b.classList.toggle("active", Number(b.dataset.speed) === sp);
          });
          if (isAudioSuppressedForPreview()) {
            stopAllVoices(0.02);
            pauseBgm();
          } else if (running && bgmAudioEntry && config.bgmEnabled && !bgmPlaying) {
            startBgm(false);
          }
          showToast(sp === 1 ? "已恢复 1× 正常预览速度" : `预览倍速：${sp}×（录制时自动按 1×）`);
        }
        document.querySelectorAll(".speed-btn, .fs-speed-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            setPlaybackSpeed(Number(btn.dataset.speed) || 1);
          });
        });
        el("chkMuteFastForward").addEventListener("change", (e) => {
          config.muteFastForward = e.target.checked;
          if (isAudioSuppressedForPreview()) {
            stopAllVoices(0.02);
            pauseBgm();
          }
          scheduleSaveConfig();
        });

        // Auto Seed Finder buttons (v3.5)
        el("btnAutoFindSeed").addEventListener("click", startAutoFindSeeds);
        el("btnAutoFindSeed2").addEventListener("click", startAutoFindSeeds);

        // Recording automation (A1, A6, v3.5)
        function applyIntroHoldSec(val, switchToFixed = false) {
          config.introHoldSec = Math.max(0, Math.min(3, Number(val) || 0));
          const lbl = `${config.introHoldSec.toFixed(2)} s`;
          el("rngIntroHoldSec").value = String(config.introHoldSec);
          el("valIntroHoldSec").textContent = lbl;
          el("rngIntroHoldSecQuick").value = String(config.introHoldSec);
          el("valIntroHoldSecQuick").textContent = lbl;
          if (switchToFixed && config.introHoldMode !== "fixed") {
            config.introHoldMode = "fixed";
            el("introHoldMode").value = "fixed";
          }
        }
        function applyIntroHoldSpinRing(checked) {
          config.introHoldSpinRing = !!checked;
          el("chkIntroHoldSpinRing").checked = config.introHoldSpinRing;
          el("chkIntroHoldSpinRingQuick").checked = config.introHoldSpinRing;
        }
        el("introHoldMode").addEventListener("change", (e) => (config.introHoldMode = e.target.value));
        el("rngIntroHoldSec").addEventListener("input", (e) => applyIntroHoldSec(e.target.value, true));
        el("rngIntroHoldSecQuick").addEventListener("input", (e) => applyIntroHoldSec(e.target.value, true));
        el("chkIntroHoldSpinRing").addEventListener("change", (e) => applyIntroHoldSpinRing(e.target.checked));
        el("chkIntroHoldSpinRingQuick").addEventListener("change", (e) => applyIntroHoldSpinRing(e.target.checked));
        el("recAutoStopMode").addEventListener("change", (e) => (config.recAutoStopMode = e.target.value));
        el("rngRecTailSec").addEventListener("input", (e) => {
          config.recTailSec = Number(e.target.value);
          el("valRecTailSec").textContent = `${config.recTailSec.toFixed(1)} s`;
        });
        el("exportFormat").addEventListener("change", (e) => {
          config.exportFormat = e.target.value === "webm" ? "webm" : "mp4";
          updateExportFormatUI();
        });
        el("exportQuality").addEventListener("change", (e) => {
          config.exportQuality = ["ultra_slim", "smart_hd", "balanced", "high", "ultra"].includes(e.target.value) ? e.target.value : "smart_hd";
        });
        el("chkUseWebCodecs").addEventListener("change", (e) => {
          config.useWebCodecs = e.target.checked;
          updateExportFormatUI();
        });
        el("chkMobileCompatRec").addEventListener("change", (e) => {
          config.mobileCompatRec = e.target.checked;
          updateExportFormatUI();
        });
        el("chkFixWebmDuration").addEventListener("change", (e) => (config.fixWebmDuration = e.target.checked));

        // Persistence & factory reset (A3 — 2-click confirm avoids blocked window.confirm)
        el("chkAutoSave").addEventListener("change", (e) => {
          config.autoSave = e.target.checked;
          if (config.autoSave) {
            saveConfigNow();
            ["sprites", "particleSprites", "milestoneImages", "bgImage", "introAudio", "collisionAudio", "escapeAudio", "bgmAudio", "milestoneAudio"].forEach(saveAssetSlotToDB);
            updateCacheStatus("已开启自动记忆");
          } else {
            try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
            updateCacheStatus("已暂停自动记忆");
          }
        });
        // Reset parameters only (preserve all imported sprites, bg & audio assets)
        el("btnResetParamsOnly").addEventListener("click", () => {
          const keepAutoSave = config.autoSave;
          Object.assign(config, DEFAULT_CONFIG);
          config.autoSave = keepAutoSave;
          bgCacheKey = "";
          syncControlsFromConfig();
          saveConfigNow();
          applyCanvasLayout(false);
          resetSim(!config.pauseOnReset);
          showToast("已恢复全部默认参数（已导入的贴图与音频已保留）");
        });

        // Double-click any range slider to reset it to its factory default value
        document.querySelectorAll('.controls-panel input[type="range"]').forEach((slider) => {
          const defaultVal = slider.getAttribute("value");
          if (defaultVal === null) return;
          slider.title = "双击恢复默认值";
          slider.addEventListener("dblclick", () => {
            if (slider.id === "rngRingRadius" || slider.id === "rngRingRadiusQuick") {
              applyRingRadius(DEFAULT_CONFIG.ringRadius);
              scheduleSaveConfig();
              showToast(`已恢复圆环大小默认：${fmtPxMul(DEFAULT_CONFIG.ringRadius, RING_R)}`);
              return;
            }
            slider.value = defaultVal;
            slider.dispatchEvent(new Event("input", { bubbles: true }));
            const fieldLabel = slider.closest(".field")?.querySelector("label");
            const valText = fieldLabel?.querySelector(".val")?.textContent || defaultVal;
            showToast(`已恢复默认值：${valText}`);
          });
        });

        el("btnFactoryReset").addEventListener("click", async () => {
          const btn = el("btnFactoryReset");
          if (!isFactoryResetArmed) {
            isFactoryResetArmed = true;
            btn.classList.add("btn-warn-armed");
            btn.textContent = "再点一次确认清空全部缓存";
            clearTimeout(factoryResetArmTimer);
            factoryResetArmTimer = setTimeout(() => {
              isFactoryResetArmed = false;
              btn.classList.remove("btn-warn-armed");
              btn.textContent = "⚠ 恢复出厂并清空缓存";
            }, 3200);
            return;
          }
          clearTimeout(factoryResetArmTimer);
          isFactoryResetArmed = false;
          btn.classList.remove("btn-warn-armed");
          btn.textContent = "⚠ 恢复出厂并清空缓存";

          stopAllVoices(0.02);
          stopBgm(true);
          try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(TAB_STORAGE_KEY); } catch (_) {}
          await clearAllAssetsDB();
          spriteAssets.forEach((s) => s.url && URL.revokeObjectURL(s.url));
          particleSprites.forEach((s) => s.url && URL.revokeObjectURL(s.url));
          milestoneImages.forEach((s) => s.url && URL.revokeObjectURL(s.url));
          if (bgImageEntry && bgImageEntry.url) URL.revokeObjectURL(bgImageEntry.url);
          spriteAssets.length = 0;
          particleSprites.length = 0;
          milestoneImages.length = 0;
          bgImageEntry = null;
          bgCacheKey = "";
          introAudioEntry = null;
          bgmAudioEntry = null;
          audioBuffers.length = 0;
          escapeAudioBuffers.length = 0;
          milestoneAudioBuffers.length = 0;
          milestonePreviewLock = false;
          milestonePreviewIdx = 0;
          Object.assign(config, DEFAULT_CONFIG);
          syncControlsFromConfig();
          renderBgImageInfo();
          renderSpriteList();
          renderParticleSpriteList();
          renderMilestoneImageList();
          renderIntroAudioInfo();
          renderBgmAudioInfo();
          renderAudioList();
          renderEscapeAudioList();
          renderMilestoneAudioList();
          applyCanvasLayout(false);
          resetSim(!config.pauseOnReset);
          updateCacheStatus("已清空本地缓存并恢复默认");
          showToast("已恢复出厂默认并清空全部缓存");
        });

        // JSON config / full theme pack export & import (B6)
        el("btnExportJson").addEventListener("click", () => {
          const blob = new Blob([JSON.stringify(config, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `ring-escape-config-seed${config.seed}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast("已导出纯参数 JSON");
        });
        el("btnExportThemePack").addEventListener("click", exportThemePack);
        el("inputImportJson").addEventListener("change", async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) await importJsonFile(file);
        });

        bindCustomPresetsUI({ setupDropZone });
        if (typeof bindArenaEditorUI === "function") bindArenaEditorUI({ setupDropZone });
      }

