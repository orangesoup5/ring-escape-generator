      function syncControlsFromConfig() {
        el("aspectRatio").value = config.aspectRatio;
        el("exportRes").value = String(config.exportRes);
        el("exportFps").value = String(config.exportFps);
        el("rhythmPreset").value = RHYTHM_PRESETS[config.rhythmPreset] ? config.rhythmPreset : "custom";
        el("gameplayPreset").value = GAMEPLAY_PRESETS[config.gameplayPreset] ? config.gameplayPreset : "custom";
        syncSeedPresetUI();

        el("txtLine1").value = config.line1;
        el("txtLine2").value = config.line2;
        el("txtHighlight").value = config.highlight;
        el("colorHighlight").value = config.highlightColor;
        el("txtCountTpl").value = config.countTpl;
        el("chkCountPopFx").checked = !!config.countPopFx;
        el("colorBg").value = config.bgColor;
        el("colorText").value = config.textColor;
        el("colorRing").value = config.ringColor;

        el("bgMode").value = config.bgMode;
        el("bgFitMode").value = config.bgFitMode;
        el("rngBgOpacity").value = Math.round(config.bgOpacity * 100);
        el("valBgOpacity").textContent = `${Math.round(config.bgOpacity * 100)}%`;
        el("rngBgBlur").value = config.bgBlur;
        el("valBgBlur").textContent = `${config.bgBlur} px`;
        el("rngBgDim").value = config.bgDim;
        el("valBgDim").textContent = `${config.bgDim}%`;
        el("chkChromaCleanEdges").checked = !!config.chromaCleanEdges;

        el("spritePickMode").value = config.spritePickMode;
        const ballSkinEl = el("defaultBallSkin");
        if (ballSkinEl) ballSkinEl.value = config.defaultBallSkin || "flat_palette";
        const ballBorderEl = el("defaultBallBorder");
        if (ballBorderEl) ballBorderEl.value = config.defaultBallBorder || "white";
        const ballColorEl = el("colorDefaultBall");
        if (ballColorEl) ballColorEl.value = config.defaultBallColor || "#3b82f6";
        const ballColorWrap = el("defaultBallColorWrap");
        if (ballColorWrap) ballColorWrap.style.display = config.defaultBallSkin === "flat_single" ? "" : "none";
        const ballBorderWrap = el("defaultBallBorderWrap");
        if (ballBorderWrap) ballBorderWrap.style.display = config.defaultBallSkin === "classic_gloss" ? "none" : "";
        const flatSkinBtn = el("btnSkinFlatModern");
        const classicSkinBtn = el("btnSkinClassicGloss");
        if (flatSkinBtn) flatSkinBtn.classList.toggle("btn-soft", config.defaultBallSkin !== "classic_gloss");
        if (classicSkinBtn) classicSkinBtn.classList.toggle("btn-soft", config.defaultBallSkin === "classic_gloss");
        el("chkCircleClip").checked = !!config.circleClip;
        el("spriteFitMode").value = config.spriteFitMode;
        el("rngSpriteScale").value = config.spriteScale;
        el("valSpriteScale").textContent = `${Number(config.spriteScale).toFixed(2)}×`;
        el("rngHitboxScale").value = config.hitboxScale;
        el("valHitboxScale").textContent = `${Number(config.hitboxScale).toFixed(2)}× (${Math.round(getEffectiveHitboxRadius(1))}px)`;
        el("rngBaseRadiusQuick").value = config.spriteRadius;
        el("valBaseRadiusQuick").textContent = `${(config.spriteRadius / DEFAULT_CONFIG.spriteRadius).toFixed(2)}× (${Math.round(config.spriteRadius)}px)`;
        const rr = Math.round(Number(config.ringRadius) || RING_R);
        const rrLbl = `${((Number(config.ringRadius) || RING_R) / RING_R).toFixed(2)}× (${rr}px)`;
        el("rngRingRadius").value = String(rr);
        el("valRingRadius").textContent = rrLbl;
        el("rngRingRadiusQuick").value = String(rr);
        el("valRingRadiusQuick").textContent = rrLbl;
        el("chkShowHitbox").checked = !!config.showHitbox;

        el("ringLayerCount").value = String(config.ringLayerCount);
        el("ringLayoutMode").value = config.ringLayoutMode;
        el("rngRingLayerGap").value = String(Math.max(60, Math.min(400, Number(config.ringLayerGap) || 160)));
        el("numRingLayerGap").value = String(Math.round(Number(config.ringLayerGap) || 160));
        el("valRingLayerGap").textContent = `${Math.round(Number(config.ringLayerGap) || 160)} px`;
        el("rngGapAngleQuick").value = String(Math.max(15, Math.min(160, Number(config.gapAngleDeg) || 62)));
        el("numGapAngleQuick").value = String(Math.round(Number(config.gapAngleDeg) || 62));
        el("valGapAngleQuick").textContent = `${Math.round(Number(config.gapAngleDeg) || 62)}°`;
        el("chkCameraEnabled").checked = !!config.cameraEnabled;
        const camPresetEl = el("cameraPreset");
        if (camPresetEl) camPresetEl.value = (typeof CAMERA_PRESETS !== "undefined" && CAMERA_PRESETS[config.cameraPreset]) ? config.cameraPreset : "custom";
        const cz = Math.max(0.15, Math.min(6.0, Number(config.cameraZoom) || 1.0));
        el("rngCameraZoom").value = String(Math.max(0.25, Math.min(3.0, cz)));
        el("numCameraZoom").value = cz.toFixed(2);
        el("valCameraZoom").textContent = `${cz.toFixed(2)}×`;
        const fsZoomBtn = el("btnFsZoomReset");
        if (fsZoomBtn) fsZoomBtn.textContent = `${cz.toFixed(2)}×`;
        el("cameraTarget").value = config.cameraTarget;
        const fsTargetEl = el("fsCameraTarget");
        if (fsTargetEl) fsTargetEl.value = config.cameraTarget;
        el("cameraOnEscape").value = config.cameraOnEscape;
        const onEscRow = el("cameraOnEscapeRow");
        if (onEscRow) onEscRow.style.display = config.cameraTarget === "first" ? "" : "none";
        el("cameraAllEscaped").value = config.cameraAllEscaped || "follow_last";
        const cs = Math.max(0, Math.min(95, Number(config.cameraSmooth) || 0));
        el("rngCameraSmooth").value = String(cs);
        el("valCameraSmooth").textContent = cs === 0 ? "0%（锁死）" : `${cs}%`;
        const sw = Math.max(0.1, Math.min(2.0, Number(config.cameraSwitchSec) || 0.65));
        el("rngCameraSwitchSec").value = String(sw);
        el("valCameraSwitchSec").textContent = `${sw.toFixed(2)} s`;
        const sa = Math.max(0, Math.min(45, Number(config.cameraSwitchArc) || 0));
        el("rngCameraSwitchArc").value = String(sa);
        el("valCameraSwitchArc").textContent = `${sa}%`;
        const hd = Math.max(0.5, Math.min(10.0, Number(config.cameraHoldSec) || 2.4));
        el("rngCameraHoldSec").value = String(hd);
        el("valCameraHoldSec").textContent = `${hd.toFixed(1)} s`;
        el("chkCameraAutoZoom").checked = config.cameraAutoZoom !== false;
        el("cameraReticleMode").value = config.cameraReticleMode || "preview_only";
        el("cameraWheelMode").value = config.cameraWheelMode === "switch_ball" ? "switch_ball" : "zoom";
        el("chkCameraWorldBg").checked = !!config.cameraWorldBg;
        el("chkCameraGrid").checked = !!config.cameraGrid;
        if (typeof updateSpectatorFocusUI === "function") updateSpectatorFocusUI();
        updateRingCorridorHint();
        el("ringGapCount").value = String(config.ringGapCount);
        el("multiRingSpawnRule").value = config.multiRingSpawnRule;
        el("rngLayerPhase").value = config.layerPhaseDeg;
        el("valLayerPhase").textContent = `${config.layerPhaseDeg}°`;
        el("chkLayerAltDir").checked = !!config.layerAltDir;
        el("rngLayerSpeedMul").value = config.layerSpeedMul;
        el("valLayerSpeedMul").textContent = `${Number(config.layerSpeedMul).toFixed(2)}×`;
        el("rngDynSpeedStep").value = config.dynSpeedStep;
        el("valDynSpeedStep").textContent = `${config.dynSpeedStep}°/s`;
        el("rngDynGapStep").value = config.dynGapStep;
        el("valDynGapStep").textContent = `${config.dynGapStep}°`;
        el("rngDynRadiusStep").value = config.dynRadiusStep;
        el("valDynRadiusStep").textContent = `${config.dynRadiusStep} px`;
        el("chkDynReverse").checked = !!config.dynReverseOnEscape;
        el("ballSizeMode").value = config.ballSizeMode;
        el("rngBallShrink").value = config.ballShrinkPct;
        el("valBallShrink").textContent = `${Number(config.ballShrinkPct).toFixed(1)}%`;

        el("ringStyle").value = config.ringStyle;
        el("colorRing2").value = config.ringColor2;
        el("chkRingEscapeFx").checked = !!config.ringEscapeFx;
        el("chkRingGlow").checked = !!config.ringGlow;
        el("rngRingGlowSize").value = config.ringGlowSize;
        el("valRingGlowSize").textContent = `${(config.ringGlowSize / DEFAULT_CONFIG.ringGlowSize).toFixed(2)}× (${Math.round(config.ringGlowSize)}px)`;

        el("motionMode").value = config.motionMode;
        if (el("motionModeQuick")) el("motionModeQuick").value = config.motionMode;
        el("endMode").value = config.endMode;
        el("countThreshold").value = config.countThreshold;
        el("timeThreshold").value = config.timeThreshold;
        el("safetyMax").value = config.safetyMax;
        el("spawnCount").value = config.spawnCount;
        el("chkTrail").checked = !!config.trail;
        el("trailPreset").value = config.trailPreset;
        el("colorTrail").value = config.trailColor;
        el("rngTrailLen").value = config.trailLen;
        el("valTrailLen").textContent = String(config.trailLen);
        el("chkStars").checked = !!config.stars;
        el("particlePreset").value = config.particlePreset;
        el("colorParticle").value = config.particleColor;
        el("rngParticleCount").value = config.particleCount;
        el("valParticleCount").textContent = String(config.particleCount);
        el("chkPauseOnReset").checked = !!config.pauseOnReset;
        el("chkOuterCollision").checked = !!config.outerRingCollision;

        el("collisionAudioMode").value = config.collisionAudioMode;
        el("rngCooldown").value = config.cooldownMs;
        el("valCooldown").textContent = `${config.cooldownMs} ms`;
        el("rngCollisionVol").value = Math.round(config.collisionVolume * 100);
        el("valCollisionVol").textContent = `${Math.round(config.collisionVolume * 100)}%`;
        el("rngPolyphony").value = config.polyphony;
        el("valPolyphony").textContent = String(config.polyphony);
        el("audioPickMode").value = config.audioPickMode;
        el("audioMaxDur").value = String(config.audioMaxDur);
        el("chkPitchJitter").checked = !!config.pitchJitter;

        el("chkEscapeAudioEnabled").checked = !!config.escapeAudioEnabled;
        el("escapeFallbackMode").value = config.escapeFallbackMode;
        el("rngEscapeCooldown").value = config.escapeCooldownMs;
        el("valEscapeCooldown").textContent = `${config.escapeCooldownMs} ms`;
        el("rngEscapeVol").value = Math.round(config.escapeVolume * 100);
        el("valEscapeVol").textContent = `${Math.round(config.escapeVolume * 100)}%`;
        el("rngEscapePolyphony").value = config.escapePolyphony;
        el("valEscapePolyphony").textContent = String(config.escapePolyphony);
        el("escapePickMode").value = config.escapePickMode;
        el("escapeMaxDur").value = String(config.escapeMaxDur);
        el("chkEscapePitchJitter").checked = !!config.escapePitchJitter;

        el("chkBgmEnabled").checked = !!config.bgmEnabled;
        el("chkBgmLoop").checked = !!config.bgmLoop;
        el("rngBgmVol").value = Math.round(config.bgmVolume * 100);
        el("valBgmVol").textContent = `${Math.round(config.bgmVolume * 100)}%`;
        el("chkBgmDucking").checked = !!config.bgmDucking;
        el("rngBgmDuckAmt").value = Math.round(config.bgmDuckAmount * 100);
        el("valBgmDuckAmt").textContent = `${Math.round(config.bgmDuckAmount * 100)}%`;
        el("bgmResetMode").value = config.bgmResetMode;

        el("chkMilestoneEnabled").checked = !!config.milestoneEnabled;
        el("chkMilestonePreviewLock").checked = !!milestonePreviewLock;
        el("txtMilestoneTargets").value = config.milestoneTargets;
        el("milestonePickMode").value = config.milestonePickMode;
        el("rngMilestoneVol").value = Math.round(config.milestoneVolume * 100);
        el("valMilestoneVol").textContent = `${Math.round(config.milestoneVolume * 100)}%`;
        el("milestoneFx").value = config.milestoneFx;
        el("txtMilestoneTpl").value = config.milestoneTpl;
        el("milestoneLayer").value = config.milestoneLayer;
        el("milestoneLayout").value = config.milestoneLayout;
        el("milestonePosPreset").value = config.milestonePosPreset;
        el("milestoneImgShape").value = config.milestoneImgShape;
        el("rngMilestoneOffsetX").value = String(config.milestoneOffsetX);
        el("valMilestoneOffsetX").textContent = `${config.milestoneOffsetX} px`;
        el("rngMilestoneOffsetY").value = String(config.milestoneOffsetY);
        el("valMilestoneOffsetY").textContent = `${config.milestoneOffsetY} px`;
        const msImgSz = Math.max(20, Math.min(8000, Math.round(Number(config.milestoneImgSize) || 300)));
        el("rngMilestoneImgSize").value = String(Math.max(80, Math.min(2400, msImgSz)));
        el("numMilestoneImgSize").value = String(msImgSz);
        el("valMilestoneImgSize").textContent = `${msImgSz} px`;
        el("rngMilestoneImgRot").value = String(config.milestoneImgRot);
        el("valMilestoneImgRot").textContent = `${config.milestoneImgRot}°`;
        el("rngMilestoneTextSize").value = String(config.milestoneTextSize);
        el("valMilestoneTextSize").textContent = `${config.milestoneTextSize} px`;
        el("rngMilestoneStrokeWidth").value = String(config.milestoneStrokeWidth);
        el("valMilestoneStrokeWidth").textContent = `${config.milestoneStrokeWidth} px`;
        el("colorMilestoneText").value = config.milestoneTextColor;
        el("colorMilestoneStroke").value = config.milestoneStrokeColor;
        el("colorMilestonePlate").value = config.milestonePlateColor;
        el("chkMilestoneShowPlate").checked = !!config.milestoneShowPlate;
        el("rngMilestonePlateOpacity").value = String(Math.round(config.milestonePlateOpacity * 100));
        el("valMilestonePlateOpacity").textContent = `${Math.round(config.milestonePlateOpacity * 100)}%`;
        el("milestoneDurationMode").value = config.milestoneDurationMode;
        el("rngMilestoneDuration").value = String(config.milestoneDurationSec);
        el("valMilestoneDuration").textContent = `${Number(config.milestoneDurationSec).toFixed(1)} s`;
        el("milestoneAlphaCurve").value = config.milestoneAlphaCurve;
        el("rngMilestoneOpacity").value = String(Math.round(config.milestoneOpacity * 100));
        el("valMilestoneOpacity").textContent = `${Math.round(config.milestoneOpacity * 100)}%`;
        el("rngMilestoneFadeIn").value = String(config.milestoneFadeInSec);
        el("valMilestoneFadeIn").textContent = `${Number(config.milestoneFadeInSec).toFixed(2)} s`;
        el("rngMilestoneFadeOut").value = String(config.milestoneFadeOutSec);
        el("valMilestoneFadeOut").textContent = `${Number(config.milestoneFadeOutSec).toFixed(2)} s`;
        el("milestoneAnim").value = config.milestoneAnim;
        el("milestoneIdleMotion").value = config.milestoneIdleMotion;

        el("audioOverflowMode").value = config.audioOverflowMode;
        el("introAudioMode").value = config.introAudioMode;
        el("rngIntroVol").value = Math.round(config.introVolume * 100);
        el("valIntroVol").textContent = `${Math.round(config.introVolume * 100)}%`;
        el("rngVolume").value = Math.round(config.volume * 100);
        el("valVolume").textContent = `${Math.round(config.volume * 100)}%`;
        el("chkAutoTrim").checked = !!config.audioAutoTrim;
        el("chkAutoNorm").checked = !!config.audioAutoNorm;
        el("chkLimiter").checked = !!config.limiter;

        el("introHoldMode").value = config.introHoldMode;
        el("rngIntroHoldSec").value = config.introHoldSec;
        el("valIntroHoldSec").textContent = `${Number(config.introHoldSec).toFixed(2)} s`;
        el("rngIntroHoldSecQuick").value = config.introHoldSec;
        el("valIntroHoldSecQuick").textContent = `${Number(config.introHoldSec).toFixed(2)} s`;
        el("chkIntroHoldSpinRing").checked = !!config.introHoldSpinRing;
        el("chkIntroHoldSpinRingQuick").checked = !!config.introHoldSpinRing;
        el("chkMuteFastForward").checked = !!config.muteFastForward;
        el("recAutoStopMode").value = config.recAutoStopMode;
        el("rngRecTailSec").value = config.recTailSec;
        el("valRecTailSec").textContent = `${Number(config.recTailSec).toFixed(1)} s`;
        el("exportFormat").value = config.exportFormat;
        el("exportQuality").value = config.exportQuality;
        el("chkUseWebCodecs").checked = config.useWebCodecs !== false;
        el("chkMobileCompatRec").checked = !!config.mobileCompatRec;
        el("chkFixWebmDuration").checked = !!config.fixWebmDuration;
        el("chkAutoSave").checked = !!config.autoSave;
        updateExportFormatUI();

        el("seedInput").value = config.seed;
        if (el("arenaSeedInput")) el("arenaSeedInput").value = String(Number.isFinite(Number(config.arenaSeed)) ? config.arenaSeed : 82);
        if (el("colorArenaBg")) el("colorArenaBg").value = config.bgColor || "#ffffff";
        if (el("physicsFeelPreset")) el("physicsFeelPreset").value = config.physicsFeelPreset || "classic_gravity";
        if (el("hitboxMode")) el("hitboxMode").value = config.hitboxMode || "circle";
        if (el("chkConstantSpeed")) el("chkConstantSpeed").checked = !!config.constantSpeedEnabled;
        if (el("rngConstantSpeed")) el("rngConstantSpeed").value = String(config.constantSpeedVal || 560);
        if (el("valConstantSpeed")) el("valConstantSpeed").textContent = String(config.constantSpeedVal || 560);
        if (el("rngLinearDamping")) el("rngLinearDamping").value = String(config.linearDamping || 0);
        if (el("valLinearDamping")) el("valLinearDamping").textContent = Number(config.linearDamping || 0).toFixed(2);
        el("rngGravity").value = String(Number.isFinite(Number(config.gravity)) ? Number(config.gravity) : 1650);
        el("valGravity").textContent = String(Number.isFinite(Number(config.gravity)) ? Number(config.gravity) : 1650);
        el("rngBounce").value = config.bounce;
        el("valBounce").textContent = Number(config.bounce).toFixed(2);
        el("rngRingSpeed").value = config.ringSpeedDeg;
        el("valRingSpeed").textContent = `${config.ringSpeedDeg}°/s`;
        el("rngGapAngle").value = config.gapAngleDeg;
        el("valGapAngle").textContent = `${config.gapAngleDeg}°`;
        el("rngInitGap").value = config.initGapDeg;
        el("valInitGap").textContent = `${config.initGapDeg}°`;
        el("rngSpriteSize").value = config.spriteRadius;
        el("valSpriteSize").textContent = `${(config.spriteRadius / DEFAULT_CONFIG.spriteRadius).toFixed(2)}× (${Math.round(config.spriteRadius)}px)`;
        el("rngRingWidth").value = config.ringWidth;
        el("valRingWidth").textContent = `${(config.ringWidth / DEFAULT_CONFIG.ringWidth).toFixed(2)}× (${Math.round(config.ringWidth)}px)`;

        reconnectAudioGraph();
        updateAudioStatusUI();
      }

      function updateRingCorridorHint() {
        const hint = el("ringCorridorHint");
        if (!hint) return;
        const count = Math.max(1, Math.min(30, Math.round(Number(config.ringLayerCount) || 1)));
        if (count <= 1) {
          hint.style.display = "none";
          return;
        }
        const baseR = Math.max(80, Math.min(500, Number(config.ringRadius) || RING_R));
        const radii = getRingLayerRadii(count, baseR);
        const step = radii.length >= 2 ? (radii[1] - radii[0]) : 0;
        const net = step - (Number(config.ringWidth) || 12);
        const ballDiam = getEffectiveHitboxRadius(1) * 2;
        const outerR = Math.round(radii[radii.length - 1]);
        const innerR = Math.round(radii[0]);
        hint.style.display = "block";
        if (net < ballDiam + 8) {
          hint.style.color = "#b91c1c";
          hint.textContent = `⚠ 通道偏窄：${count} 圈（内 ${innerR} → 外 ${outerR}px），净宽 ${Math.round(net)}px ＜ 球直径 ${Math.round(ballDiam)}px，建议增大层间距或缩小碰撞箱。`;
        } else {
          hint.style.color = "";
          hint.textContent = `✓ ${count} 圈（内 ${innerR} → 外 ${outerR}px）· 通道净宽 ${Math.round(net)}px（球直径 ${Math.round(ballDiam)}px），弹跳顺畅。`;
        }
      }

      // Reusable drag-to-reorder helper for asset chips (A5)
      function attachChipReorder(chip, poolKey, pool, idx, onAfterReorder) {
        chip.draggable = true;
        chip.addEventListener("dragstart", (e) => {
          internalChipDrag = { poolKey, idx };
          e.stopPropagation();
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            try { e.dataTransfer.setData("text/plain", `chip:${poolKey}:${idx}`); } catch (_) {}
          }
        });
        chip.addEventListener("dragover", (e) => {
          if (!internalChipDrag || internalChipDrag.poolKey !== poolKey || internalChipDrag.idx === idx) return;
          e.preventDefault();
          e.stopPropagation();
          chip.classList.add("chip-drag-over");
        });
        chip.addEventListener("dragleave", () => chip.classList.remove("chip-drag-over"));
        chip.addEventListener("drop", (e) => {
          if (!internalChipDrag || internalChipDrag.poolKey !== poolKey) return;
          e.preventDefault();
          e.stopPropagation();
          chip.classList.remove("chip-drag-over");
          const from = internalChipDrag.idx;
          internalChipDrag = null;
          if (from === idx || from < 0 || from >= pool.length) return;
          const [moved] = pool.splice(from, 1);
          pool.splice(idx, 0, moved);
          onAfterReorder();
        });
        chip.addEventListener("dragend", () => {
          internalChipDrag = null;
          document.querySelectorAll(".chip-drag-over").forEach((elItem) => elItem.classList.remove("chip-drag-over"));
        });
      }

      function renderBgImageInfo() {
        const list = el("bgImageInfo");
        list.innerHTML = "";
        if (!bgImageEntry) {
          el("bgImageLabel").textContent = "未导入";
          return;
        }
        el("bgImageLabel").textContent = "已载入 1 张";
        const chip = document.createElement("div");
        chip.className = "thumb-chip";
        chip.title = bgImageEntry.name;
        const img = document.createElement("img");
        img.src = bgImageEntry.url;
        const rm = document.createElement("button");
        rm.className = "rm";
        rm.type = "button";
        rm.textContent = "×";
        rm.onclick = () => el("btnClearBgImage").click();
        chip.appendChild(img);
        chip.appendChild(rm);
        list.appendChild(chip);
      }

      function renderSpriteList() {
        const list = el("spriteList");
        list.innerHTML = "";
        const enabledCount = spriteAssets.filter((s) => s.enabled !== false).length;
        const defaultBallLbl =
          config.defaultBallSkin === "classic_gloss"
            ? "默认高光粉球"
            : config.defaultBallSkin === "flat_single"
              ? "默认扁平单色球"
              : "默认扁平多色球";
        el("spriteCountLabel").textContent =
          spriteAssets.length === 0 ? defaultBallLbl : `已载入 ${spriteAssets.length} 张（启用 ${enabledCount}）`;
        spriteAssets.forEach((s, idx) => {
          const chip = document.createElement("div");
          chip.className = "thumb-chip" + (s.enabled === false ? " disabled" : "");
          chip.title = `${s.name}（点击左上角停用/启用，拖拽排序）`;
          const img = document.createElement("img");
          img.src = s.url;
          const tog = document.createElement("button");
          tog.className = "tog";
          tog.type = "button";
          tog.title = s.enabled === false ? "重新启用" : "临时停用";
          tog.textContent = s.enabled === false ? "⊘" : "✓";
          tog.onclick = (ev) => {
            ev.stopPropagation();
            s.enabled = s.enabled === false;
            if (!s.enabled) {
              balls.forEach((b) => { if (b.sprite && b.sprite.id === s.id) b.sprite = pickSprite(); });
            }
            renderSpriteList();
            saveAssetSlotToDB("sprites");
          };
          const rm = document.createElement("button");
          rm.className = "rm";
          rm.type = "button";
          rm.textContent = "×";
          rm.onclick = (ev) => {
            ev.stopPropagation();
            userTouchedSlots.add("sprites");
            URL.revokeObjectURL(s.url);
            spriteAssets.splice(idx, 1);
            balls.forEach((b) => { if (b.sprite && b.sprite.id === s.id) b.sprite = pickSprite(); });
            renderSpriteList();
            saveAssetSlotToDB("sprites");
          };
          attachChipReorder(chip, "sprites", spriteAssets, idx, () => {
            renderSpriteList();
            saveAssetSlotToDB("sprites");
          });
          chip.appendChild(img);
          chip.appendChild(tog);
          chip.appendChild(rm);
          list.appendChild(chip);
        });
      }

      function renderIntroAudioInfo() {
        const list = el("introAudioInfo");
        list.innerHTML = "";
        if (!introAudioEntry) { el("introAudioLabel").textContent = "未设置"; return; }
        el("introAudioLabel").textContent = `已载入 (${(introAudioEntry.dur || 0).toFixed(2)}s)`;
        const chip = document.createElement("div");
        chip.className = "audio-chip";
        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "play-btn";
        playBtn.title = "试听入场音频";
        playBtn.textContent = "▶";
        playBtn.onclick = async () => {
          if (!(await unlockAudio())) { showToast("请先点击「开启声音」解锁浏览器音频"); return; }
          if (config.volume <= 0 || config.introVolume <= 0) { showToast("当前主音量或入场音量为 0"); return; }
          playIntroAudio(true);
        };
        const span = document.createElement("span");
        span.className = "audio-name";
        span.textContent = introAudioEntry.name;
        span.title = introAudioEntry.name;
        const dur = document.createElement("span");
        dur.className = "audio-dur";
        dur.textContent = `(${(introAudioEntry.dur || 0).toFixed(2)}s)`;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.title = "清除入场音频";
        rm.textContent = "×";
        rm.onclick = () => {
          userTouchedSlots.add("introAudio");
          introAudioEntry = null;
          introExclusiveUntilMs = 0;
          renderIntroAudioInfo();
          saveAssetSlotToDB("introAudio");
        };
        chip.appendChild(playBtn);
        chip.appendChild(span);
        chip.appendChild(dur);
        chip.appendChild(rm);
        list.appendChild(chip);
      }

      function renderBgmAudioInfo() {
        const list = el("bgmAudioInfo");
        list.innerHTML = "";
        if (!bgmAudioEntry) { el("bgmAudioLabel").textContent = "未设置"; return; }
        el("bgmAudioLabel").textContent = `已载入 (${(bgmAudioEntry.dur || 0).toFixed(1)}s)`;
        const chip = document.createElement("div");
        chip.className = "audio-chip";
        const span = document.createElement("span");
        span.className = "audio-name";
        span.textContent = bgmAudioEntry.name;
        span.title = bgmAudioEntry.name;
        const dur = document.createElement("span");
        dur.className = "audio-dur";
        dur.textContent = `(${(bgmAudioEntry.dur || 0).toFixed(1)}s)`;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.title = "清除 BGM";
        rm.textContent = "×";
        rm.onclick = () => el("btnClearBgmAudio").click();
        chip.appendChild(span);
        chip.appendChild(dur);
        chip.appendChild(rm);
        list.appendChild(chip);
      }

      function renderParticleSpriteList() {
        const list = el("particleSpriteList");
        list.innerHTML = "";
        const enabledCount = particleSprites.filter((s) => s.enabled !== false).length;
        el("particleSpriteLabel").textContent =
          particleSprites.length === 0 ? "未导入" : `已导入 ${particleSprites.length} 张（启用 ${enabledCount}）`;
        particleSprites.forEach((s, idx) => {
          const chip = document.createElement("div");
          chip.className = "thumb-chip" + (s.enabled === false ? " disabled" : "");
          chip.title = `${s.name}（点击左上角停用/启用，拖拽排序）`;
          const img = document.createElement("img");
          img.src = s.url;
          const tog = document.createElement("button");
          tog.className = "tog";
          tog.type = "button";
          tog.textContent = s.enabled === false ? "⊘" : "✓";
          tog.onclick = (ev) => {
            ev.stopPropagation();
            s.enabled = s.enabled === false;
            renderParticleSpriteList();
            saveAssetSlotToDB("particleSprites");
          };
          const rm = document.createElement("button");
          rm.className = "rm";
          rm.type = "button";
          rm.textContent = "×";
          rm.onclick = (ev) => {
            ev.stopPropagation();
            userTouchedSlots.add("particleSprites");
            URL.revokeObjectURL(s.url);
            particleSprites.splice(idx, 1);
            if (particleSprites.length === 0 && config.particlePreset === "custom") {
              config.particlePreset = "star4";
              el("particlePreset").value = "star4";
            }
            renderParticleSpriteList();
            saveAssetSlotToDB("particleSprites");
          };
          attachChipReorder(chip, "particleSprites", particleSprites, idx, () => {
            renderParticleSpriteList();
            saveAssetSlotToDB("particleSprites");
          });
          chip.appendChild(img);
          chip.appendChild(tog);
          chip.appendChild(rm);
          list.appendChild(chip);
        });
      }

      function renderMilestoneImageList() {
        const list = el("milestoneImageList");
        if (!list) return;
        list.innerHTML = "";
        const enabledList = milestoneImages.filter((s) => s.enabled !== false);
        el("milestoneImageLabel").textContent =
          milestoneImages.length === 0 ? "未导入" : `已导入 ${milestoneImages.length} 张（启用 ${enabledList.length}）`;
        milestoneImages.forEach((s, idx) => {
          const chip = document.createElement("div");
          chip.className = "thumb-chip" + (s.enabled === false ? " disabled" : "");
          chip.title = `${s.name}（点击预览此图，左上角停用/启用，拖拽排序）`;
          const img = document.createElement("img");
          img.src = s.url;
          chip.addEventListener("click", () => {
            const enIdx = milestoneImages.filter((it) => it.enabled !== false).indexOf(s);
            if (enIdx >= 0) milestonePreviewIdx = enIdx;
            if (!milestonePreviewLock) {
              milestonePreviewLock = true;
              el("chkMilestonePreviewLock").checked = true;
            }
            milestoneBanner = null;
            showToast(`正在预览彩蛋图：${s.name}`);
          });
          const tog = document.createElement("button");
          tog.className = "tog";
          tog.type = "button";
          tog.title = s.enabled === false ? "重新启用" : "临时停用";
          tog.textContent = s.enabled === false ? "⊘" : "✓";
          tog.onclick = (ev) => {
            ev.stopPropagation();
            s.enabled = s.enabled === false;
            renderMilestoneImageList();
            saveAssetSlotToDB("milestoneImages");
          };
          const rm = document.createElement("button");
          rm.className = "rm";
          rm.type = "button";
          rm.textContent = "×";
          rm.onclick = (ev) => {
            ev.stopPropagation();
            userTouchedSlots.add("milestoneImages");
            URL.revokeObjectURL(s.url);
            milestoneImages.splice(idx, 1);
            milestonePreviewIdx = 0;
            renderMilestoneImageList();
            saveAssetSlotToDB("milestoneImages");
          };
          attachChipReorder(chip, "milestoneImages", milestoneImages, idx, () => {
            renderMilestoneImageList();
            saveAssetSlotToDB("milestoneImages");
          });
          chip.appendChild(img);
          chip.appendChild(tog);
          chip.appendChild(rm);
          list.appendChild(chip);
        });
      }

      function renderPoolAudioList(listId, labelId, poolKey, pool, testFn, emptyLabel, onRemove) {
        const list = el(listId);
        list.innerHTML = "";
        const enabledCount = pool.filter((it) => it.enabled !== false).length;
        el(labelId).textContent =
          pool.length === 0 ? emptyLabel : `已载入 ${pool.length} 个（启用 ${enabledCount}）`;
        pool.forEach((a, idx) => {
          const chip = document.createElement("div");
          chip.className = "audio-chip" + (a.enabled === false ? " disabled" : "");
          chip.title = `${a.name}（点击喇叭临时静音，拖拽排序）`;

          const playBtn = document.createElement("button");
          playBtn.type = "button";
          playBtn.className = "play-btn";
          playBtn.title = "试听此音频";
          playBtn.textContent = "▶";
          playBtn.onclick = async (ev) => {
            ev.stopPropagation();
            if (!(await unlockAudio())) { showToast("请先点击「开启声音」解锁浏览器音频"); return; }
            testFn(a);
          };

          const togBtn = document.createElement("button");
          togBtn.type = "button";
          togBtn.className = "tog-btn";
          togBtn.title = a.enabled === false ? "恢复启用" : "临时静音";
          togBtn.textContent = a.enabled === false ? "🔇" : "🔊";
          togBtn.onclick = (ev) => {
            ev.stopPropagation();
            a.enabled = a.enabled === false;
            renderPoolAudioList(listId, labelId, poolKey, pool, testFn, emptyLabel, onRemove);
            saveAssetSlotToDB(poolKey);
          };

          const span = document.createElement("span");
          span.className = "audio-name";
          span.textContent = a.name;

          const dur = document.createElement("span");
          dur.className = "audio-dur";
          dur.textContent = `(${(a.dur || 0).toFixed(2)}s)`;

          const rm = document.createElement("button");
          rm.type = "button";
          rm.title = "移除";
          rm.textContent = "×";
          rm.onclick = (ev) => {
            ev.stopPropagation();
            onRemove(idx);
          };

          attachChipReorder(chip, poolKey, pool, idx, () => {
            renderPoolAudioList(listId, labelId, poolKey, pool, testFn, emptyLabel, onRemove);
            saveAssetSlotToDB(poolKey);
          });

          chip.appendChild(playBtn);
          chip.appendChild(togBtn);
          chip.appendChild(span);
          chip.appendChild(dur);
          chip.appendChild(rm);
          list.appendChild(chip);
        });
      }

      function renderAudioList() {
        renderPoolAudioList(
          "audioList", "audioCountLabel", "collisionAudio", audioBuffers,
          (a) => triggerSound("wall", 1, { force: true, entry: a }), "内置合成音",
          (idx) => { userTouchedSlots.add("collisionAudio"); audioBuffers.splice(idx, 1); lastAudioIdx = -1; renderAudioList(); saveAssetSlotToDB("collisionAudio"); }
        );
      }

      function renderEscapeAudioList() {
        const emptyText = config.escapeFallbackMode === "collision" ? "复用碰撞音频池" : "内置逃离音";
        renderPoolAudioList(
          "escapeAudioList", "escapeAudioCountLabel", "escapeAudio", escapeAudioBuffers,
          (a) => triggerSound("escape", 1, { force: true, entry: a }), emptyText,
          (idx) => { userTouchedSlots.add("escapeAudio"); escapeAudioBuffers.splice(idx, 1); lastEscapeIdx = -1; renderEscapeAudioList(); saveAssetSlotToDB("escapeAudio"); }
        );
      }

      function renderMilestoneAudioList() {
        renderPoolAudioList(
          "milestoneAudioList", "milestoneAudioLabel", "milestoneAudio", milestoneAudioBuffers,
          (a) => playMilestoneAudio({ force: true, entry: a }), "未设置",
          (idx) => { userTouchedSlots.add("milestoneAudio"); milestoneAudioBuffers.splice(idx, 1); milestoneOrderIdx = 0; renderMilestoneAudioList(); saveAssetSlotToDB("milestoneAudio"); }
        );
      }

      // Restore config synchronously & IndexedDB assets asynchronously (A3)
      function restoreConfigFromLocalStorage() {
        try {
          const savedTab = localStorage.getItem(TAB_STORAGE_KEY);
          if (savedTab) activeTab = savedTab;
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.autoSave !== false) {
              normalizeConfigObject(parsed);
            }
          }
        } catch (_) {}
      }

      async function restoreAssetsFromDB() {
        if (!config.autoSave) return;
        const db = await openAssetsDB();
        if (!db) return;
        const readSlot = (key) => new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, "readonly");
            const req = tx.objectStore(IDB_STORE).get(key);
            req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
            req.onerror = () => resolve([]);
          } catch (_) {
            resolve([]);
          }
        });

        const loadImgSlot = async (slotKey, targetArr, renderFn) => {
          if (userTouchedSlots.has(slotKey)) return 0;
          const items = await readSlot(slotKey);
          if (userTouchedSlots.has(slotKey) || items.length === 0) return 0;
          for (const it of items) {
            if (!it || !it.rawBytes) continue;
            const blob = new Blob([it.rawBytes], { type: it.mimeType || inferMimeFromName(it.name, "image/png") });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            await new Promise((r) => { img.onload = r; img.onerror = r; img.src = url; });
            targetArr.push({ id: assetIdCounter++, img, url, name: it.name, mimeType: it.mimeType, rawBytes: it.rawBytes, enabled: it.enabled !== false });
          }
          renderFn();
          return targetArr.length;
        };

        const loadAudioItems = async (items, applyFn, onDeferredDone = null) => {
          const ctxAudio = getOrCreateAudioContext();
          if (!ctxAudio) return 0;
          let count = 0;
          for (const it of items) {
            if (!it || !it.rawBytes) continue;
            try {
              const rawBuf = await decodeArrayBuffer(ctxAudio, it.rawBytes);
              applyFn(it, rawBuf, ctxAudio);
              count++;
            } catch (_) {
              pendingLazyAudio.push({
                fn: async (unlockedCtx) => {
                  const rawBuf = await decodeArrayBuffer(unlockedCtx, it.rawBytes);
                  applyFn(it, rawBuf, unlockedCtx);
                  if (onDeferredDone) onDeferredDone();
                },
              });
            }
          }
          return count;
        };

        let restoredTotal = 0;
        restoredTotal += await loadImgSlot("sprites", spriteAssets, renderSpriteList);
        if (spriteAssets.length > 0) {
          balls.forEach((b) => { if (!b.sprite) b.sprite = pickSprite(); });
        }
        restoredTotal += await loadImgSlot("particleSprites", particleSprites, renderParticleSpriteList);
        restoredTotal += await loadImgSlot("milestoneImages", milestoneImages, renderMilestoneImageList);

        if (!userTouchedSlots.has("bgImage")) {
          const bgItems = await readSlot("bgImage");
          if (!userTouchedSlots.has("bgImage") && bgItems[0]?.rawBytes) {
            const it = bgItems[0];
            const blob = new Blob([it.rawBytes], { type: it.mimeType || inferMimeFromName(it.name, "image/png") });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            await new Promise((r) => { img.onload = r; img.onerror = r; img.src = url; });
            bgImageEntry = { id: assetIdCounter++, img, url, name: it.name, mimeType: it.mimeType, rawBytes: it.rawBytes };
            bgCacheKey = "";
            renderBgImageInfo();
            restoredTotal++;
          }
        }

        if (!userTouchedSlots.has("introAudio")) {
          const items = await readSlot("introAudio");
          if (!userTouchedSlots.has("introAudio") && items[0]?.rawBytes) {
            restoredTotal += await loadAudioItems([items[0]], (it, rawBuf, ctxAudio) => {
              const processed = processAudioBuffer(ctxAudio, rawBuf);
              introAudioEntry = { id: assetIdCounter++, rawBuffer: rawBuf, buffer: processed, name: it.name, mimeType: it.mimeType, rawBytes: it.rawBytes, rawDur: rawBuf.duration, dur: processed.duration };
              renderIntroAudioInfo();
            });
          }
        }
        if (!userTouchedSlots.has("bgmAudio")) {
          const items = await readSlot("bgmAudio");
          if (!userTouchedSlots.has("bgmAudio") && items[0]?.rawBytes) {
            restoredTotal += await loadAudioItems([items[0]], (it, rawBuf) => {
              bgmAudioEntry = { id: assetIdCounter++, buffer: rawBuf, name: it.name, mimeType: it.mimeType, rawBytes: it.rawBytes, dur: rawBuf.duration };
              renderBgmAudioInfo();
              updateAudioStatusUI();
            });
          }
        }
        const restorePool = async (slotKey, pool, renderFn) => {
          if (userTouchedSlots.has(slotKey)) return 0;
          const items = await readSlot(slotKey);
          if (userTouchedSlots.has(slotKey) || items.length === 0) return 0;
          const c = await loadAudioItems(items, (it, rawBuf, ctxAudio) => {
            const processed = processAudioBuffer(ctxAudio, rawBuf);
            pool.push({ id: assetIdCounter++, rawBuffer: rawBuf, buffer: processed, name: it.name, mimeType: it.mimeType, rawBytes: it.rawBytes, rawDur: rawBuf.duration, dur: processed.duration, enabled: it.enabled !== false });
          }, renderFn);
          renderFn();
          return c;
        };
        restoredTotal += await restorePool("collisionAudio", audioBuffers, renderAudioList);
        restoredTotal += await restorePool("escapeAudio", escapeAudioBuffers, renderEscapeAudioList);
        restoredTotal += await restorePool("milestoneAudio", milestoneAudioBuffers, renderMilestoneAudioList);

        if (restoredTotal > 0) {
          updateCacheStatus(`已自动还原 ${restoredTotal} 项本地素材`);
        }
      }

      // Initialize (restore saved config synchronously, restore assets asynchronously)
      restoreConfigFromLocalStorage();
      bindUI();
      applyTab(activeTab, false);
      syncControlsFromConfig();
      if (typeof syncArenaTabFromConfig === "function") syncArenaTabFromConfig();
      renderBgImageInfo();
      renderIntroAudioInfo();
      renderBgmAudioInfo();
      renderParticleSpriteList();
      renderMilestoneImageList();
      renderAudioList();
      renderEscapeAudioList();
      renderMilestoneAudioList();
      applyCanvasLayout(false);
      resetSim(!config.pauseOnReset, { skipAudio: true });
      restoreAssetsFromDB();
      if (typeof restoreCustomArenaSkillsFromDB === "function") restoreCustomArenaSkillsFromDB();
      if (typeof restoreArenaFightersFromDB === "function") restoreArenaFightersFromDB();
      if (typeof restoreCustomArenaFontFromDB === "function") restoreCustomArenaFontFromDB();
      loadCustomPresetsFromDB();
      requestAnimationFrame(loop);
