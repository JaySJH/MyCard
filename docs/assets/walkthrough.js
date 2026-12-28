/* ==========================================================================
   MyCard v1.2 — Video-Style Animated Walkthrough Player
   Pure vanilla JS (requestAnimationFrame timeline engine), zero MP4 needed.
   Uses persistent scene DOM (getScene + mount + update) so CSS transitions
   and animations run smoothly without innerHTML teardown/flicker.
   ========================================================================== */
(function () {
  'use strict';

  const PLAYLIST_ID = 'wtPlaylist';
  const STAGE_ID = 'wtStageViewport';
  const SCREEN_ID = 'wtDeviceScreen';

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function typeSlice(full, t, start, end) {
    if (t <= start) return '';
    if (t >= end) return full;
    const p = (t - start) / (end - start);
    return full.slice(0, Math.max(1, Math.round(full.length * p)));
  }

  /* ---------- Common Mini Helpers ---------- */
  function miniDots(level, color, cls = '') {
    let h = `<span class="mc-dots ${cls}">`;
    for (let i = 0; i < 5; i++) {
      h += `<i style="background:${i < level ? color : 'var(--border)'}"></i>`;
    }
    return h + '</span>';
  }

  function setDots(dotsEl, level, color) {
    if (!dotsEl) return;
    const items = dotsEl.querySelectorAll('i');
    for (let i = 0; i < items.length; i++) {
      items[i].style.background = i < level ? color : 'var(--border)';
    }
  }

  function setHidden(el, hidden) {
    if (!el) return;
    el.classList.toggle('mc-hidden', Boolean(hidden));
  }

  function miniTabbar(active) {
    return `
      <div class="mc-tabbar" style="position:absolute;left:0;right:0;bottom:0;padding:5px 6px 4px;border-radius:0;">
        <div class="mc-tab-btn ${active === 'home' ? 'active' : ''}" style="font-size:9.5px;"><span class="ico" style="font-size:14px;">⌂</span>首頁</div>
        <div class="mc-tab-btn ${active === 'decks' ? 'active' : ''}" style="font-size:9.5px;"><span class="ico" style="font-size:14px;">▤</span>單字庫</div>
        <div class="mc-tab-btn ${active === 'stats' ? 'active' : ''}" style="font-size:9.5px;"><span class="ico" style="font-size:14px;">▥</span>學習統計</div>
      </div>
    `;
  }

  /* ---------- 6 Video-Style Feature Walkthrough Chapters ---------- */
  const CHAPTERS = [
    {
      id: 'srs',
      num: '01',
      badge: 'SRS 排程',
      title: 'SRS 今日到期複習與首頁儀表板',
      desc: '依各單字庫分本列出到期張數，完成複習後進度條與連續天數同步更新。',
      duration: 13,
      steps: [
        { at: 0,    text: '首頁顯示今日進度、掌握率與「今日到期複習」分庫清單。', cursor: [50, 58] },
        { at: 2.5,  text: '點擊「English Vocabulary · 8 張」進入該庫專屬到期複習。', cursor: [50, 62], tap: true },
        { at: 5.0,  text: '進入 StudyView 顯示到期卡片「ephemeral」，輕點翻面確認釋義。', cursor: [50, 50], tap: true },
        { at: 8.0,  text: '點擊「已記住」，SRS 自動將下次複習排程延後至 7 天後！', cursor: [73, 79], tap: true },
        { at: 10.5, text: '返回首頁：進度、正確率更新，並點亮「🔥 連續 1 天」徽章。', cursor: [78, 12] }
      ],
      getScene(t) {
        if (t < 4.4) return 'home-before';
        if (t < 10.2) return 'study';
        return 'home-after';
      },
      mount(stage, scene) {
        if (scene === 'home-before') {
          stage.innerHTML = `
            <div class="wt-hdr">
              <div><div class="wt-hdr-sub">12月28日 星期一</div><div class="wt-hdr-title">今日學習</div></div>
            </div>
            <div class="wt-paper">
              <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:6px;">
                <strong>學習進度</strong><span style="color:var(--text-secondary);">3 / 11 張</span>
              </div>
              <div class="wt-pbar"><i style="width:27%;"></i></div>
              <div class="mc-metrics-4" style="margin-top:9px;">
                <div><div class="mc-m-val" style="font-size:13px;">2</div><div class="mc-m-lbl" style="font-size:9px;">單字庫</div></div>
                <div><div class="mc-m-val" style="font-size:13px;">11</div><div class="mc-m-lbl" style="font-size:9px;">總卡片</div></div>
                <div><div class="mc-m-val" style="font-size:13px;">27%</div><div class="mc-m-lbl" style="font-size:9px;">掌握率</div></div>
                <div><div class="mc-m-val" style="font-size:13px;">0%</div><div class="mc-m-lbl" style="font-size:9px;">正確率</div></div>
              </div>
            </div>
            <div class="wt-paper" data-ref="dueCard">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <div class="mc-due-icon" style="width:28px;height:28px;font-size:13px;">⏰</div>
                <div style="flex:1;">
                  <div style="font-size:12px;font-weight:600;">今日到期複習</div>
                  <div style="font-size:9.5px;color:var(--text-secondary);">共 2 本單字庫、11 張待複習</div>
                </div>
                <span class="mc-pill-btn" style="padding:3px 7px;font-size:9.5px;">全部一起</span>
              </div>
              <div class="mc-due-row" data-ref="enRow" style="padding:7px 8px;margin-bottom:5px;transition:outline-color 0.2s ease;">
                <span class="mc-due-stripe" style="background:var(--sage);height:14px;"></span>
                <span style="flex:1;font-size:11px;font-weight:600;">English Vocabulary</span>
                <span class="mc-due-count" style="font-size:9.5px;">8 張</span>
              </div>
              <div class="mc-due-row" style="padding:7px 8px;">
                <span class="mc-due-stripe" style="background:var(--slate);height:14px;"></span>
                <span style="flex:1;font-size:11px;font-weight:600;">JLPT N3 Vocab</span>
                <span class="mc-due-count" style="font-size:9.5px;">3 張</span>
              </div>
            </div>
            ${miniTabbar('home')}
          `;
        } else if (scene === 'study') {
          stage.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
              <div>
                <div style="font-size:12.5px;font-weight:600;">English Vocabulary</div>
                <div style="font-size:10px;color:var(--text-secondary);">1 / 8 · 今日到期</div>
              </div>
              <span class="mc-badge sage" data-ref="scoreBadge" style="font-size:9.5px;">✓ 0</span>
            </div>
            <div class="wt-pbar" style="margin-bottom:10px;"><i data-ref="studyBar" style="width:6%;background:var(--sage);"></i></div>
            <div class="wt-card-3d-wrap">
              <div class="wt-card-3d" data-ref="card3d">
                <div class="wt-card-face front">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="mc-badge crimson" style="font-size:9px;">ADJ · 挑戰</span>
                    ${miniDots(2, 'var(--sage)')}
                  </div>
                  <div style="text-align:center;">
                    <div style="font-size:25px;font-weight:400;margin-bottom:6px;">ephemeral</div>
                    <span class="mc-pill-btn" style="font-size:10px;padding:4px 10px;">🔊 發音</span>
                  </div>
                  <div style="text-align:center;font-size:9.5px;color:var(--text-muted);">輕點翻轉查看答案</div>
                </div>
                <div class="wt-card-face back">
                  <span class="wt-stamp ok mc-hidden" data-ref="stampOk">已記住 ✓</span>
                  <div style="display:flex;justify-content:space-between;">
                    <strong style="font-size:14px;">ephemeral</strong>
                    ${miniDots(2, 'var(--sage)', 'wt-back-dots')}
                  </div>
                  <div>
                    <div style="font-size:10px;color:var(--text-muted);">釋義</div>
                    <div style="font-size:14px;font-weight:500;margin-bottom:8px;">Lasting for a very short time</div>
                    <div style="font-size:10.5px;color:var(--text-secondary);background:var(--bg);padding:7px;border-radius:8px;">The ephemeral beauty of cherry blossoms.</div>
                  </div>
                  <div style="font-size:9.5px;color:var(--sage);font-weight:600;text-align:right;">SRS 下次複習：7 天後</div>
                </div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
              <div class="mc-block-btn crimson-outline" style="padding:9px;font-size:11.5px;">✕ 還不熟</div>
              <div class="mc-block-btn sage" data-ref="okBtn" style="padding:9px;font-size:11.5px;transition:box-shadow 0.2s ease;">✓ 已記住</div>
            </div>
          `;
        } else {
          stage.innerHTML = `
            <div class="wt-hdr">
              <div><div class="wt-hdr-sub">12月28日 星期一</div><div class="wt-hdr-title">今日學習</div></div>
              <span class="mc-streak-pill" style="font-size:10px;animation:mcPopIn 0.3s ease;">🔥 連續 1 天</span>
            </div>
            <div class="wt-paper hl-sage">
              <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:6px;">
                <strong>學習進度</strong><span style="color:var(--sage);font-weight:600;">4 / 11 張</span>
              </div>
              <div class="wt-pbar"><i style="width:36%;background:var(--sage);"></i></div>
              <div class="mc-metrics-4" style="margin-top:9px;">
                <div><div class="mc-m-val" style="font-size:13px;">2</div><div class="mc-m-lbl" style="font-size:9px;">單字庫</div></div>
                <div><div class="mc-m-val" style="font-size:13px;">11</div><div class="mc-m-lbl" style="font-size:9px;">總卡片</div></div>
                <div><div class="mc-m-val" style="font-size:13px;color:var(--sage);">36%</div><div class="mc-m-lbl" style="font-size:9px;">掌握率</div></div>
                <div><div class="mc-m-val" style="font-size:13px;color:var(--sage);">100%</div><div class="mc-m-lbl" style="font-size:9px;">正確率</div></div>
              </div>
            </div>
            <div class="wt-paper">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;">
                <div class="mc-due-icon" style="width:28px;height:28px;font-size:13px;">⏰</div>
                <div>
                  <div style="font-size:12px;font-weight:600;">今日到期複習</div>
                  <div style="font-size:9.5px;color:var(--text-secondary);">剩餘 10 張待複習</div>
                </div>
              </div>
              <div class="mc-due-row" style="padding:7px 8px;margin-bottom:5px;">
                <span class="mc-due-stripe" style="background:var(--sage);height:14px;"></span>
                <span style="flex:1;font-size:11px;font-weight:600;">English Vocabulary</span>
                <span class="mc-due-count" style="font-size:9.5px;">7 張 ↓</span>
              </div>
              <div class="mc-due-row" style="padding:7px 8px;">
                <span class="mc-due-stripe" style="background:var(--slate);height:14px;"></span>
                <span style="flex:1;font-size:11px;font-weight:600;">JLPT N3 Vocab</span>
                <span class="mc-due-count" style="font-size:9.5px;">3 張</span>
              </div>
            </div>
            ${miniTabbar('home')}
          `;
        }
        return { dark: false };
      },
      update(stage, scene, t) {
        if (scene === 'home-before') {
          const hl = t >= 2.3;
          stage.querySelector('[data-ref="dueCard"]')?.classList.toggle('hl', hl);
          const enRow = stage.querySelector('[data-ref="enRow"]');
          if (enRow) enRow.style.outline = hl ? '2px solid var(--crimson)' : 'none';
        } else if (scene === 'study') {
          const flipped = t >= 6.4;
          const swipeOk = t >= 8.4;
          const card3d = stage.querySelector('[data-ref="card3d"]');
          if (card3d) {
            card3d.classList.toggle('flipped', flipped && !swipeOk);
            card3d.classList.toggle('swipe-right', swipeOk);
          }
          setHidden(stage.querySelector('[data-ref="stampOk"]'), !swipeOk);
          const score = stage.querySelector('[data-ref="scoreBadge"]');
          if (score) score.textContent = `✓ ${swipeOk ? 1 : 0}`;
          const bar = stage.querySelector('[data-ref="studyBar"]');
          if (bar) bar.style.width = `${swipeOk ? 18 : 6}%`;
          setDots(stage.querySelector('.wt-back-dots'), swipeOk ? 3 : 2, 'var(--sage)');
          const okBtn = stage.querySelector('[data-ref="okBtn"]');
          if (okBtn) okBtn.style.boxShadow = swipeOk ? '0 0 0 3px rgba(102,125,97,0.3)' : 'none';
        }
        return { dark: false };
      }
    },

    {
      id: 'flip-undo',
      num: '02',
      badge: '翻卡核心',
      title: '3D 翻卡、滑動手勢、挖空提示與 Undo',
      desc: '展示不劇透例句挖空提示、3D 翻轉、左右滑動評分與上一步反悔還原。',
      duration: 15,
      steps: [
        { at: 0,    text: '點擊右下角 💡 燈泡按鈕，顯示挖空例句不直接劇透答案。', cursor: [82, 82], tap: true },
        { at: 3.0,  text: '輕點卡片執行 180° 真實 3D 紙質翻轉，揭曉釋義與完整例句。', cursor: [50, 48], tap: true },
        { at: 6.0,  text: '手滑向左拖曳標記「✕ 還不熟」，卡片同步傾斜並蓋上印記。', cursor: [20, 50], tap: true },
        { at: 9.0,  text: '按錯別擔心！點擊上方「↩ 上一步」精準還原評分與熟練度。', cursor: [62, 11], tap: true },
        { at: 11.8, text: '向右滑標記「已記住 ✓」，完成後自動統計正確率並支援錯題重練。', cursor: [80, 50], tap: true }
      ],
      getScene(t) {
        return t >= 13.0 ? 'done' : 'study';
      },
      mount(stage, scene) {
        if (scene === 'done') {
          stage.innerHTML = `
            <div style="display:flex;flex-direction:column;justify-content:center;height:100%;text-align:center;gap:10px;animation:mcPopIn 0.3s ease;">
              <div style="font-size:38px;color:var(--sage);">✓</div>
              <div style="font-size:18px;font-weight:600;">本次學習完成</div>
              <div class="wt-paper" style="text-align:left;">
                <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
                  <span style="font-size:11px;color:var(--text-secondary);">正確率</span>
                  <strong style="font-size:19px;color:var(--sage);">75%</strong>
                </div>
                <div class="wt-pbar" style="margin-bottom:8px;"><i style="width:75%;background:var(--sage);"></i></div>
                <div style="display:flex;justify-content:space-around;font-size:11.5px;font-weight:600;">
                  <span style="color:var(--sage);">已掌握 6 張</span>
                  <span style="color:var(--crimson);">需再加強 2 張</span>
                </div>
              </div>
              <div class="mc-block-btn crimson-outline" style="font-size:11.5px;padding:9px;">只重練答錯的單字 (2 張)</div>
              <div class="mc-block-btn primary" style="font-size:11.5px;padding:9px;">完成學習</div>
            </div>
          `;
        } else {
          stage.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
              <div>
                <div style="font-size:12.5px;font-weight:600;">English Vocabulary</div>
                <div style="font-size:10px;color:var(--text-secondary);" data-ref="subLine">1 / 8</div>
              </div>
              <span class="mc-pill-btn" data-ref="undoBtn" style="padding:3px 7px;font-size:9.5px;transition:all 0.2s ease;">↩ 上一步</span>
            </div>
            <div class="wt-banner-ok mc-hidden" data-ref="undoToast" style="color:var(--crimson);border-color:rgba(140,41,46,0.3);background:rgba(140,41,46,0.08);">↩ 已還原「ephemeral」上一筆評分</div>
            <div class="wt-card-3d-wrap">
              <div class="wt-card-3d" data-ref="card3d">
                <div class="wt-card-face front">
                  <div style="display:flex;justify-content:space-between;">
                    <span class="mc-badge crimson" style="font-size:9px;">ADJ · 挑戰</span>
                    ${miniDots(2, 'var(--sage)')}
                  </div>
                  <div style="text-align:center;">
                    <div style="font-size:25px;font-weight:400;margin-bottom:8px;">ephemeral</div>
                    <span class="mc-pill-btn" data-ref="speakPill" style="font-size:10px;padding:4px 10px;">🔊 發音</span>
                    <div class="mc-hint-box mc-hidden" data-ref="hintBox" style="font-size:10px;">例句線索：The <strong>_____</strong> beauty of cherry blossoms.<br>釋義提示：共 29 字（開頭「L…」）</div>
                  </div>
                  <div style="text-align:center;font-size:9.5px;color:var(--text-muted);">輕點卡片翻轉</div>
                </div>
                <div class="wt-card-face back">
                  <span class="wt-stamp no mc-hidden" data-ref="stampNo">✕ 還不熟</span>
                  <span class="wt-stamp ok mc-hidden" data-ref="stampOk">已記住 ✓</span>
                  <div style="display:flex;justify-content:space-between;">
                    <strong style="font-size:14px;">ephemeral</strong>
                    ${miniDots(2, 'var(--sage)', 'wt-back-dots')}
                  </div>
                  <div>
                    <div style="font-size:10px;color:var(--text-muted);">釋義</div>
                    <div style="font-size:14px;font-weight:500;margin-bottom:8px;">Lasting for a very short time</div>
                    <div style="font-size:10.5px;color:var(--text-secondary);background:var(--bg);padding:7px;border-radius:8px;">The ephemeral beauty of cherry blossoms.</div>
                  </div>
                  <div style="text-align:center;font-size:9.5px;color:var(--text-muted);">← 左滑還不熟 · 右滑已記住 →</div>
                </div>
              </div>
            </div>
            <div data-ref="frontBtns" style="display:flex;gap:8px;">
              <div class="mc-block-btn primary" style="flex:1;padding:9px;font-size:11.5px;">查看釋義</div>
              <div class="mc-pill-btn" style="padding:0 12px;border-radius:9px;font-size:14px;color:var(--ochre);background:rgba(189,138,82,0.16);border-color:var(--ochre);">💡</div>
            </div>
            <div data-ref="backBtns" class="mc-hidden" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="mc-block-btn crimson-outline" style="padding:9px;font-size:11.5px;">✕ 還不熟</div>
              <div class="mc-block-btn sage" style="padding:9px;font-size:11.5px;">✓ 已記住</div>
            </div>
          `;
        }
        return { dark: false };
      },
      update(stage, scene, t) {
        if (scene !== 'study') return { dark: false };
        const showHint = t >= 1.0 && t < 3.4;
        const flipped = t >= 3.4;
        const swipeLeft = t >= 6.2 && t < 8.8;
        const undone = t >= 8.8 && t < 11.8;
        const swipeRight = t >= 11.8;
        const undoToast = t >= 9.0 && t < 11.0;

        const subLine = stage.querySelector('[data-ref="subLine"]');
        if (subLine) subLine.textContent = `1 / 8${swipeLeft ? ' · ✕ 1' : (swipeRight ? ' · ✓ 1' : '')}`;

        const undoBtn = stage.querySelector('[data-ref="undoBtn"]');
        if (undoBtn) {
          undoBtn.style.background = undone ? 'rgba(140,41,46,0.14)' : '';
          undoBtn.style.color = undone ? 'var(--crimson)' : '';
          undoBtn.style.borderColor = undone ? 'var(--crimson)' : '';
        }

        setHidden(stage.querySelector('[data-ref="undoToast"]'), !undoToast);
        setHidden(stage.querySelector('[data-ref="hintBox"]'), !showHint);
        setHidden(stage.querySelector('[data-ref="speakPill"]'), showHint);
        setHidden(stage.querySelector('[data-ref="stampNo"]'), !swipeLeft);
        setHidden(stage.querySelector('[data-ref="stampOk"]'), !swipeRight);
        setHidden(stage.querySelector('[data-ref="frontBtns"]'), flipped);
        setHidden(stage.querySelector('[data-ref="backBtns"]'), !flipped);

        const card3d = stage.querySelector('[data-ref="card3d"]');
        if (card3d) {
          card3d.classList.toggle('swipe-left', swipeLeft);
          card3d.classList.toggle('swipe-right', swipeRight);
          card3d.classList.toggle('flipped', flipped && !swipeLeft && !swipeRight);
        }

        setDots(stage.querySelector('.wt-back-dots'), swipeRight ? 3 : (swipeLeft ? 1 : 2), 'var(--sage)');
        return { dark: false };
      }
    },

    {
      id: 'modes-tts',
      num: '03',
      badge: '三模式 + TTS',
      title: '三種練習模式與自動多語發音',
      desc: '支援標準／反向／聽力切換，純漢字日文單字也能精準判斷並以 0.75x 慢速朗讀。',
      duration: 14,
      steps: [
        { at: 0,    text: '點擊上方模式選單，自由切換標準、反向測驗與聽力模式。', cursor: [68, 12], tap: true },
        { at: 2.8,  text: '「反向測驗」正面只顯示釋義，訓練主動拼出原字的能力。', cursor: [50, 48] },
        { at: 6.0,  text: '「聽力模式」隱藏拼字，透過例句上下文辨識純漢字日文「経験」。', cursor: [50, 46], tap: true },
        { at: 9.2,  text: '開啟「慢速發音 (0.75x)」，適合初學者聽清每一個音節。', cursor: [70, 22], tap: true },
        { at: 11.4, text: '翻面揭曉日文原字、讀音「けいけん」與例句朗讀按鈕。', cursor: [50, 50] }
      ],
      getScene() { return 'study'; },
      mount(stage) {
        stage.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;position:relative;">
            <div>
              <div style="font-size:12.5px;font-weight:600;" data-ref="deckTitle">JLPT N3 Vocab</div>
              <div style="font-size:10px;color:var(--text-secondary);">ja-JP / en-US 自動識別</div>
            </div>
            <div style="display:flex;gap:4px;align-items:center;">
              <span class="mc-pill-btn" data-ref="modePill" style="padding:3px 7px;font-size:9.5px;color:var(--crimson);border-color:rgba(140,41,46,0.35);">🗂 標準</span>
              <span class="mc-speak-btn speaking" style="width:24px;height:24px;font-size:11px;">🔊</span>
            </div>
            <div class="mc-study-popover mc-hidden" data-ref="popover" style="top:30px;right:0;min-width:155px;">
              <div class="mc-pop-hdr">練習模式</div>
              <div class="mc-pop-item" style="font-size:10.5px;padding:5px 7px;">標準模式</div>
              <div class="mc-pop-item active" style="font-size:10.5px;padding:5px 7px;">反向測驗 ✓</div>
              <div class="mc-pop-item" style="font-size:10.5px;padding:5px 7px;">聽力模式</div>
              <div class="mc-pop-hdr" style="margin-top:3px;border-top:1px solid var(--border);padding-top:4px;">語速</div>
              <div class="mc-pop-item" style="font-size:10.5px;padding:5px 7px;">🐢 慢速 (0.75x)</div>
            </div>
          </div>
          <div class="wt-banner-ok mc-hidden" data-ref="slowBanner" style="font-size:10px;padding:5px 8px;">🐢 已切換慢速發音 (0.75x) · 自動偵測日語 ja-JP</div>
          <div class="wt-card-3d-wrap">
            <div class="wt-card-3d" data-ref="card3d">
              <div class="wt-card-face front">
                <div style="display:flex;justify-content:space-between;">
                  <span class="mc-badge crimson" data-ref="modeBadge" style="font-size:9px;">標準模式</span>
                  ${miniDots(3, 'var(--slate)', 'wt-front-dots')}
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;text-align:center;">
                  <div data-ref="panelStandard">
                    <div style="font-size:26px;font-weight:400;margin-bottom:8px;">経験</div>
                    <span class="mc-pill-btn" style="font-size:10px;">🔊 自動偵測：ja-JP</span>
                  </div>
                  <div data-ref="panelReverse" class="mc-hidden">
                    <div style="font-size:14px;font-weight:500;line-height:1.45;margin-bottom:8px;">The occurrence of events by chance in a happy way</div>
                    <span style="font-size:10px;color:var(--text-muted);">回想英文單字 (serendipity)</span>
                  </div>
                  <div data-ref="panelListening" class="mc-hidden" style="display:flex;flex-direction:column;align-items:center;">
                    <div style="width:74px;height:74px;border-radius:50%;border:2px solid var(--slate);background:var(--surface-2);display:flex;align-items:center;justify-content:center;color:var(--slate);margin-bottom:10px;">
                      <span class="mc-wave lg active"><span></span><span></span><span></span><span></span><span></span></span>
                    </div>
                    <div style="font-size:11.5px;font-weight:600;" data-ref="listenLabel">正在播放「経験」</div>
                    <div style="font-size:9.5px;color:var(--text-muted);margin-top:3px;">上下文例句含假名 → 自動切換日語發音</div>
                  </div>
                </div>
                <div style="text-align:center;font-size:9.5px;color:var(--text-muted);">輕點卡片揭曉答案</div>
              </div>
              <div class="wt-card-face back">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:20px;">経験</strong>
                  <span class="mc-badge slate" style="font-size:9px;">ja-JP</span>
                </div>
                <div>
                  <div style="font-size:10px;color:var(--text-muted);">釋義</div>
                  <div style="font-size:15px;font-weight:600;margin-bottom:8px;">Experience (けいけん)</div>
                  <div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:8px;font-size:11px;display:flex;justify-content:space-between;align-items:center;">
                    <span>仕事の経験が大切です。</span><span>🔊</span>
                  </div>
                </div>
                <div style="text-align:center;font-size:9.5px;color:var(--sage);font-weight:600;">純漢字日文亦能正確發音 ✓</div>
              </div>
            </div>
          </div>
        `;
        return { dark: false };
      },
      update(stage, scene, t) {
        const showMenu = t >= 0.8 && t < 2.6;
        const isReverse = t >= 2.6 && t < 6.0;
        const isListening = t >= 6.0 && t < 11.3;
        const isSlow = t >= 9.0;
        const isBack = t >= 11.3;

        const deckTitle = stage.querySelector('[data-ref="deckTitle"]');
        if (deckTitle) deckTitle.textContent = isReverse ? 'English Vocabulary' : 'JLPT N3 Vocab';
        const modePill = stage.querySelector('[data-ref="modePill"]');
        if (modePill) modePill.textContent = isReverse ? '⇄ 反向' : (isListening || isBack ? '🎧 聽力' : '🗂 標準');
        const modeBadge = stage.querySelector('[data-ref="modeBadge"]');
        if (modeBadge) {
          modeBadge.textContent = isReverse ? '反向測驗' : (isListening ? '聽力模式 · ja-JP' : '標準模式');
          modeBadge.classList.toggle('slate', isReverse);
          modeBadge.classList.toggle('crimson', !isReverse);
        }
        setDots(stage.querySelector('.wt-front-dots'), 3, isReverse ? 'var(--sage)' : 'var(--slate)');
        setHidden(stage.querySelector('[data-ref="popover"]'), !showMenu);
        setHidden(stage.querySelector('[data-ref="slowBanner"]'), !isSlow);
        setHidden(stage.querySelector('[data-ref="panelStandard"]'), isReverse || isListening);
        setHidden(stage.querySelector('[data-ref="panelReverse"]'), !isReverse);
        setHidden(stage.querySelector('[data-ref="panelListening"]'), !isListening);

        const listenLabel = stage.querySelector('[data-ref="listenLabel"]');
        if (listenLabel) listenLabel.textContent = `正在播放「経験」${isSlow ? '（0.75x）' : ''}`;

        stage.querySelector('[data-ref="card3d"]')?.classList.toggle('flipped', isBack);
        return { dark: false };
      }
    },

    {
      id: 'add-card',
      num: '04',
      badge: '表單防呆',
      title: '連續建卡、表單防呆與試聽發音',
      desc: '必填空白時停用儲存鈕；支援多行例句、即時發音預覽、逗號標籤解析與連續建卡。',
      duration: 14,
      steps: [
        { at: 0,    text: '空白狀態下，「儲存並繼續」與「新增完成」皆呈現反灰停用（防呆）。', cursor: [50, 82] },
        { at: 2.5,  text: '輸入單字「resilient」與釋義，自動解除停用並即時啟用儲存。', cursor: [40, 27] },
        { at: 6.2,  text: '點擊右上角「🔊 試聽發音」，建卡當下就能先確認讀音正確。', cursor: [80, 21], tap: true },
        { at: 8.6,  text: '標籤欄支援半形／全形逗號與頓號自動分割去重成 #標籤。', cursor: [45, 65] },
        { at: 11.2, text: '點擊「儲存並繼續新增下一張」，頂部顯示成功橫幅並清空欄位。', cursor: [50, 77], tap: true }
      ],
      getScene() { return 'form'; },
      mount(stage) {
        stage.innerHTML = `
          <div style="margin-bottom:8px;">
            <div style="font-size:17px;font-weight:400;">新增單字</div>
            <div style="font-size:9.5px;color:var(--text-secondary);">必填欄位空白時停用儲存按鈕</div>
          </div>
          <div class="wt-banner-ok mc-hidden" data-ref="savedBanner">✓ 已儲存「resilient」，可繼續新增下一張</div>
          <div class="mc-field" style="margin-bottom:8px;">
            <div class="mc-field-head" style="margin-bottom:3px;">
              <label style="font-size:10px;">單字 *</label>
              <span class="mc-pill-btn" data-ref="speakBadge" style="padding:1px 6px;font-size:9px;">🔊 試聽發音</span>
            </div>
            <div class="mc-input" style="padding:6px 8px;font-size:11.5px;min-height:29px;">
              <span data-ref="wordTxt"></span><span data-ref="wordPh" style="color:var(--text-muted);">尚未輸入…</span><span class="wt-typing-caret mc-hidden" data-ref="wordCaret"></span>
            </div>
          </div>
          <div class="mc-field" style="margin-bottom:8px;">
            <div class="mc-field-head" style="margin-bottom:3px;"><label style="font-size:10px;">釋義 *（多行自動長高）</label></div>
            <div class="mc-input" style="padding:6px 8px;font-size:11px;min-height:40px;line-height:1.35;">
              <span data-ref="defTxt"></span><span data-ref="defPh" style="color:var(--text-muted);">輸入釋義…</span><span class="wt-typing-caret mc-hidden" data-ref="defCaret"></span>
            </div>
          </div>
          <div style="display:flex;gap:5px;margin-bottom:8px;">
            <span class="mc-tag-chip active" style="font-size:9.5px;padding:2px 7px;">adj.</span>
            <span class="mc-tag-chip active" style="font-size:9.5px;padding:2px 7px;">中等</span>
          </div>
          <div class="mc-field" style="margin-bottom:9px;">
            <div class="mc-field-head" style="margin-bottom:3px;"><label style="font-size:10px;">標籤（支援 , / ， / 、）</label></div>
            <div class="mc-input" style="padding:6px 8px;font-size:11px;min-height:28px;">
              <span data-ref="tagsTxt"></span><span class="wt-typing-caret mc-hidden" data-ref="tagsCaret"></span>
            </div>
            <div data-ref="chips" data-key="" style="display:flex;gap:4px;margin-top:4px;min-height:18px;"></div>
          </div>
          <div class="mc-block-btn secondary" data-ref="contBtn" style="padding:8px;font-size:10.5px;margin-bottom:6px;opacity:0.5;">＋ 儲存並繼續新增下一張</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            <div class="mc-block-btn secondary" style="padding:8px;font-size:11px;">取消</div>
            <div class="mc-block-btn primary" data-ref="doneBtn" style="padding:8px;font-size:11px;background:var(--text-muted);">新增完成</div>
          </div>
        `;
        return { dark: false };
      },
      update(stage, scene, t) {
        const saved = t >= 11.4;
        const word = saved ? '' : typeSlice('resilient', t, 2.2, 4.2);
        const def = saved ? '' : typeSlice('Able to recover quickly from difficulties', t, 4.0, 6.2);
        const tagsStr = saved ? '' : typeSlice('ielts、positive', t, 8.4, 10.6);
        const valid = word.length > 0 && def.length > 0;
        const speaking = t >= 6.4 && t < 8.1;

        setHidden(stage.querySelector('[data-ref="savedBanner"]'), !saved);

        const wTxt = stage.querySelector('[data-ref="wordTxt"]');
        if (wTxt && wTxt.textContent !== word) wTxt.textContent = word;
        setHidden(stage.querySelector('[data-ref="wordPh"]'), Boolean(word));
        setHidden(stage.querySelector('[data-ref="wordCaret"]'), !(t >= 2.2 && t < 4.2));

        const dTxt = stage.querySelector('[data-ref="defTxt"]');
        if (dTxt && dTxt.textContent !== def) dTxt.textContent = def;
        setHidden(stage.querySelector('[data-ref="defPh"]'), Boolean(def));
        setHidden(stage.querySelector('[data-ref="defCaret"]'), !(t >= 4.0 && t < 6.2));

        const tTxt = stage.querySelector('[data-ref="tagsTxt"]');
        if (tTxt && tTxt.textContent !== tagsStr) tTxt.textContent = tagsStr;
        setHidden(stage.querySelector('[data-ref="tagsCaret"]'), !(t >= 8.4 && t < 10.6));

        const chips = tagsStr ? tagsStr.split('、').filter(Boolean) : [];
        const chipsKey = chips.join('|');
        const chipsEl = stage.querySelector('[data-ref="chips"]');
        if (chipsEl && chipsEl.dataset.key !== chipsKey) {
          chipsEl.dataset.key = chipsKey;
          chipsEl.innerHTML = chips.map(c => `<span class="mc-badge" style="font-size:9.5px;">#${c}</span>`).join('');
        }

        const speakBadge = stage.querySelector('[data-ref="speakBadge"]');
        if (speakBadge) {
          speakBadge.textContent = speaking ? '🔊 朗讀中…' : '🔊 試聽發音';
          speakBadge.style.color = speaking ? 'var(--crimson)' : '';
          speakBadge.style.borderColor = speaking ? 'var(--crimson)' : '';
        }

        const contBtn = stage.querySelector('[data-ref="contBtn"]');
        if (contBtn) {
          contBtn.style.opacity = valid ? '1' : '0.5';
          contBtn.style.borderColor = valid ? 'var(--crimson)' : '';
          contBtn.style.color = valid ? 'var(--crimson)' : '';
        }
        const doneBtn = stage.querySelector('[data-ref="doneBtn"]');
        if (doneBtn) doneBtn.style.background = valid ? '' : 'var(--text-muted)';
        return { dark: false };
      }
    },

    {
      id: 'search-filter',
      num: '05',
      badge: '搜尋整理',
      title: '跨庫搜尋、多維排序與刪除防呆',
      desc: '支援跨庫關鍵字搜尋直達卡片、4 種排序、#標籤篩選與刪除二次確認視窗。',
      duration: 13,
      steps: [
        { at: 0,    text: '在單字庫頁輸入「jlpt」，跨庫即時列出符合的單字與所屬庫名。', cursor: [45, 22] },
        { at: 3.2,  text: '點擊搜尋結果「複雑」，直接跳轉至該字卡庫並展開卡片。', cursor: [50, 56], tap: true },
        { at: 6.0,  text: '切換排序為「最不熟優先」，再點 #n3 標籤精準篩選。', cursor: [75, 36], tap: true },
        { at: 9.2,  text: '點擊「刪除」時一律跳出二次確認視窗，防止誤觸遺失資料！', cursor: [50, 55], tap: true }
      ],
      getScene(t) {
        return t < 3.6 ? 'search' : 'detail';
      },
      mount(stage, scene) {
        if (scene === 'search') {
          stage.innerHTML = `
            <div class="wt-hdr"><div><div class="wt-hdr-sub">共 2 本單字庫</div><div class="wt-hdr-title">單字庫</div></div></div>
            <div class="mc-search" style="padding:7px 10px;font-size:11.5px;margin-bottom:10px;">
              🔍 <span data-ref="queryTxt"></span><span class="wt-typing-caret"></span>
            </div>
            <div data-ref="matchWrap" class="mc-hidden">
              <div style="font-size:10px;font-weight:600;color:var(--text-secondary);margin-bottom:6px;">符合的單字 (3)</div>
              <div class="wt-paper" style="padding:8px 10px;display:flex;align-items:center;gap:7px;">
                <span>🔊</span><div><div style="font-size:12px;font-weight:600;">経験</div><div style="font-size:9.5px;color:var(--text-secondary);">JLPT N3 Vocab</div></div>
              </div>
              <div class="wt-paper" data-ref="targetCard" style="padding:8px 10px;display:flex;align-items:center;gap:7px;transition:border-color 0.2s ease, box-shadow 0.2s ease;">
                <span>🔊</span><div><div style="font-size:12px;font-weight:600;">複雑</div><div style="font-size:9.5px;color:var(--text-secondary);">JLPT N3 Vocab</div></div>
              </div>
              <div class="wt-paper" style="padding:8px 10px;display:flex;align-items:center;gap:7px;">
                <span>🔊</span><div><div style="font-size:12px;font-weight:600;">笑顔</div><div style="font-size:9.5px;color:var(--text-secondary);">JLPT N3 Vocab</div></div>
              </div>
            </div>
            ${miniTabbar('decks')}
          `;
        } else {
          stage.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span class="mc-pill-btn" style="padding:3px 8px;font-size:10px;">‹ 單字庫</span>
              <strong style="font-size:12.5px;">JLPT N3 Vocab</strong>
            </div>
            <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:8px;">
              <span class="mc-badge" data-ref="sortBadge" style="font-size:9.5px;">排序：最新建立</span>
              <span class="mc-tag-chip active" style="font-size:9.5px;padding:2px 7px;">#n3</span>
            </div>
            <div class="wt-paper hl" style="padding:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                <strong style="font-size:14px;">複雑 <span class="mc-badge crimson" style="font-size:9px;">挑戰</span></strong>
                ${miniDots(1, 'var(--slate)')}
              </div>
              <div style="font-size:10.5px;color:var(--text-secondary);margin-bottom:5px;">Complex, complicated (ふくざつ)</div>
              <div style="font-size:10px;background:var(--bg);padding:5px 7px;border-radius:6px;">この問題は複雑です。</div>
            </div>
            <div class="wt-paper" style="padding:10px;opacity:0.86;">
              <div style="display:flex;justify-content:space-between;">
                <strong style="font-size:13px;">経験</strong>
                ${miniDots(3, 'var(--slate)')}
              </div>
            </div>
            <div class="mc-alert-backdrop mc-hidden" data-ref="delAlert">
              <div class="mc-alert-box" style="max-width:240px;">
                <div class="mc-alert-body" style="padding:14px;">
                  <div class="mc-alert-title" style="font-size:13.5px;">確認刪除單字</div>
                  <div class="mc-alert-msg" style="font-size:11px;">確定要刪除「複雑」嗎？此操作無法還原。</div>
                </div>
                <div class="mc-alert-actions">
                  <div class="mc-alert-btn" style="font-size:12px;">取消</div>
                  <div class="mc-alert-btn destructive" style="font-size:12px;">刪除</div>
                </div>
              </div>
            </div>
            ${miniTabbar('decks')}
          `;
        }
        return { dark: false };
      },
      update(stage, scene, t) {
        if (scene === 'search') {
          const q = typeSlice('jlpt', t, 0.4, 1.8);
          const qEl = stage.querySelector('[data-ref="queryTxt"]');
          if (qEl && qEl.textContent !== q) qEl.textContent = q;
          setHidden(stage.querySelector('[data-ref="matchWrap"]'), !q);
          stage.querySelector('[data-ref="targetCard"]')?.classList.toggle('hl', t >= 2.8);
        } else {
          const sortedLow = t >= 6.2;
          const sortBadge = stage.querySelector('[data-ref="sortBadge"]');
          if (sortBadge) {
            sortBadge.textContent = `排序：${sortedLow ? '最不熟優先 ↓' : '最新建立'}`;
            sortBadge.classList.toggle('crimson', sortedLow);
          }
          setHidden(stage.querySelector('[data-ref="delAlert"]'), t < 9.4);
        }
        return { dark: false };
      }
    },

    {
      id: 'stats-theme',
      num: '06',
      badge: '統計與主題',
      title: '互動統計圖表、成就解鎖與深淺色',
      desc: '點擊 Lv.0–Lv.5 長條圖查看占比、成就即時解鎖，並展示和紙深淺色高對比適配。',
      duration: 13,
      steps: [
        { at: 0,    text: '進入學習統計頁，一眼掌握複習次數、正確率與掌握度分佈。', cursor: [50, 35] },
        { at: 3.0,  text: '輕點 Lv.3 長條柱，即時展開詳細張數與整體佔比。', cursor: [58, 42], tap: true },
        { at: 6.2,  text: '學習成就隨實際互動進度自動點亮解鎖。', cursor: [50, 74] },
        { at: 9.2,  text: '切換「和紙深色模式」，主按鈕與文字皆自動維持高對比閱讀！', cursor: [85, 10], tap: true }
      ],
      getScene() { return 'stats'; },
      mount(stage) {
        const heights = [20, 40, 40, 62, 40, 20];
        const counts = [1, 2, 2, 3, 2, 1];
        const colors = ['var(--surface-2)', 'var(--surface-2)', 'var(--ochre)', 'var(--ochre)', 'var(--sage)', 'var(--sage)'];
        stage.innerHTML = `
          <div class="wt-hdr">
            <div><div class="wt-hdr-sub">學習成果</div><div class="wt-hdr-title">學習統計</div></div>
            <span class="mc-badge" data-ref="themeBadge" style="font-size:9.5px;">☀ 和紙淺色</span>
          </div>
          <div class="wt-paper" style="padding:10px 11px;">
            <div style="font-size:11.5px;font-weight:600;margin-bottom:4px;">掌握度分佈 (Lv.0–Lv.5)</div>
            <div class="mc-barchart" style="height:90px;gap:6px;">
              ${counts.map((c, lv) => `
                <div class="mc-bar-col" data-ref="bar_${lv}">
                  <span class="mc-bar-num" style="font-size:9.5px;">${c}</span>
                  <span class="mc-bar-rect" style="height:${heights[lv]}px;background:${colors[lv]};"></span>
                  <span class="mc-bar-lbl" style="font-size:9px;">Lv.${lv}</span>
                </div>
              `).join('')}
            </div>
            <div class="mc-hidden" data-ref="lvDetail" style="margin-top:8px;padding:6px 8px;background:var(--surface-2);border-radius:7px;font-size:10px;font-weight:600;animation:mcSlideDown 0.2s ease;">
              等級 3（熟悉）• 3 張單字（佔比 27.3%）
            </div>
          </div>
          <div class="wt-paper" style="padding:10px 11px;">
            <div style="font-size:11.5px;font-weight:600;margin-bottom:6px;">學習成就</div>
            <div class="mc-ach-row unlocked" style="padding:5px 0;">
              <div class="mc-ach-ico" style="width:22px;height:22px;font-size:11px;">★</div>
              <div style="flex:1;font-size:11px;font-weight:600;">初試啼聲 <span style="font-weight:400;color:var(--text-secondary);">· 完成首次複習</span></div>
              <span class="mc-badge ochre" style="font-size:9px;">已解鎖</span>
            </div>
            <div class="mc-ach-row unlocked" style="padding:5px 0;">
              <div class="mc-ach-ico" style="width:22px;height:22px;font-size:11px;">★</div>
              <div style="flex:1;font-size:11px;font-weight:600;">多元庫藏 <span style="font-weight:400;color:var(--text-secondary);">· 2 個以上字卡庫</span></div>
              <span class="mc-badge ochre" style="font-size:9px;">已解鎖</span>
            </div>
          </div>
          ${miniTabbar('stats')}
        `;
        return { dark: false };
      },
      update(stage, scene, t) {
        const selLv = t >= 3.2;
        const dark = t >= 9.4;
        stage.querySelector('[data-ref="bar_3"]')?.classList.toggle('selected', selLv);
        setHidden(stage.querySelector('[data-ref="lvDetail"]'), !selLv);
        const badge = stage.querySelector('[data-ref="themeBadge"]');
        if (badge) {
          badge.textContent = dark ? '🌙 和紙深色' : '☀ 和紙淺色';
          badge.classList.toggle('ochre', dark);
        }
        return { dark };
      }
    }
  ];

  /* ---------- Engine State ---------- */
  let chapterIdx = 0;
  let elapsed = 0;
  let playing = false;
  let speed = 1;
  let autoNext = true;
  let rafId = null;
  let lastTs = null;
  let lastStepIdx = -1;
  let lastSceneKey = '';

  function curChapter() { return CHAPTERS[chapterIdx]; }

  function renderPlaylist() {
    const el = document.getElementById(PLAYLIST_ID);
    if (!el) return;
    el.innerHTML = CHAPTERS.map((ch, i) => `
      <div class="wt-chapter ${i === chapterIdx ? 'active' : ''}" data-wt-idx="${i}" role="button" tabindex="0">
        <div class="wt-chapter-num">${ch.num}</div>
        <div class="wt-chapter-body">
          <div class="wt-chapter-top">
            <span class="wt-chapter-title">${ch.title}</span>
            <span class="wt-chapter-dur">${fmtTime(ch.duration)}</span>
          </div>
          <div class="wt-chapter-desc">${ch.desc}</div>
          <div class="wt-chapter-footer">
            <div class="wt-chapter-bar"><i id="wtChBar_${i}" style="width:${i === chapterIdx ? (elapsed / ch.duration * 100) : 0}%;"></i></div>
            <button class="wt-jump-link" type="button" data-wt-jump="${ch.id}">在互動版試用 →</button>
          </div>
        </div>
      </div>
    `).join('');

    el.querySelectorAll('.wt-chapter').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-wt-jump]')) return;
        selectChapter(Number(card.getAttribute('data-wt-idx')), true);
      });
    });
    el.querySelectorAll('[data-wt-jump]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        if (window.MyCardDemo) window.MyCardDemo.openScenario(btn.getAttribute('data-wt-jump'), true);
      });
    });
  }

  function renderMarkers() {
    const wrap = document.getElementById('wtMarkers');
    if (!wrap) return;
    const ch = curChapter();
    wrap.innerHTML = ch.steps.map(st => {
      const pct = (st.at / ch.duration) * 100;
      return `<span class="wt-marker" style="left:${pct}%;"></span>`;
    }).join('');
  }

  function renderFrame() {
    const ch = curChapter();
    const stage = document.getElementById(STAGE_ID);
    const screen = document.getElementById(SCREEN_ID);
    const cursor = document.getElementById('wtCursor');
    if (!stage || !screen) return;

    // Step lookup
    let sIdx = 0;
    for (let i = 0; i < ch.steps.length; i++) {
      if (elapsed >= ch.steps[i].at) sIdx = i;
    }
    const step = ch.steps[sIdx];

    // Mount persistent scene DOM ONLY when scene changes (no 10Hz innerHTML rebuild!)
    const scene = ch.getScene(elapsed);
    const sceneKey = `${chapterIdx}:${scene}`;
    if (sceneKey !== lastSceneKey) {
      lastSceneKey = sceneKey;
      ch.mount(stage, scene);
    }

    // Smoothly mutate classes/styles/textContent in place
    const stateOut = ch.update(stage, scene, elapsed) || {};
    screen.classList.toggle('wt-phone-dark', Boolean(stateOut.dark));

    // Update subtitle & cursor on step change
    if (sIdx !== lastStepIdx) {
      lastStepIdx = sIdx;
      const subStep = document.getElementById('wtSubStep');
      const subText = document.getElementById('wtSubText');
      if (subStep) subStep.textContent = `步驟 ${sIdx + 1} / ${ch.steps.length}`;
      if (subText) subText.textContent = step.text;
      if (cursor && step.cursor) {
        cursor.classList.add('visible');
        cursor.style.left = `${step.cursor[0]}%`;
        cursor.style.top = `${step.cursor[1]}%`;
        if (step.tap) {
          cursor.classList.remove('ripple', 'pressing');
          void cursor.offsetWidth;
          cursor.classList.add('ripple', 'pressing');
          setTimeout(() => cursor.classList.remove('pressing'), 180);
        }
      }
    }

    // Update scrubber & time
    const pct = Math.min(100, Math.max(0, (elapsed / ch.duration) * 100));
    const fill = document.getElementById('wtTrackFill');
    const timeEl = document.getElementById('wtTime');
    const chBar = document.getElementById(`wtChBar_${chapterIdx}`);
    if (fill) fill.style.width = `${pct}%`;
    if (chBar) chBar.style.width = `${pct}%`;
    if (timeEl) timeEl.textContent = `${fmtTime(elapsed)} / ${fmtTime(ch.duration)}`;
  }

  function updateControlsUI() {
    const playBtn = document.getElementById('wtPlayBtn');
    const livePill = document.getElementById('wtLivePill');
    const autoBtn = document.getElementById('wtAutoBtn');
    const titleEl = document.getElementById('wtNowTitle');
    const ch = curChapter();

    if (playBtn) playBtn.textContent = playing ? '⏸ 暫停' : '▶ 播放';
    if (livePill) {
      livePill.classList.toggle('playing', playing);
      const label = livePill.querySelector('span:last-child');
      if (label) label.textContent = playing ? '播放中' : '已暫停';
    }
    if (autoBtn) autoBtn.classList.toggle('active', autoNext);
    if (titleEl) titleEl.textContent = `${ch.num} · ${ch.title}`;
    document.querySelectorAll('.wt-speed-btn').forEach(b => {
      b.classList.toggle('active', Number(b.getAttribute('data-speed')) === speed);
    });
  }

  function tick(ts) {
    if (!playing) { rafId = null; lastTs = null; return; }
    if (lastTs === null) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;

    elapsed += dt * speed;
    const ch = curChapter();
    if (elapsed >= ch.duration) {
      if (autoNext) {
        selectChapter((chapterIdx + 1) % CHAPTERS.length, true);
      } else {
        elapsed = ch.duration;
        playing = false;
        updateControlsUI();
      }
    }
    renderFrame();
    if (playing) rafId = requestAnimationFrame(tick);
  }

  function startPlayback() {
    if (elapsed >= curChapter().duration) elapsed = 0;
    playing = true;
    lastTs = null;
    updateControlsUI();
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function pausePlayback() {
    playing = false;
    updateControlsUI();
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function selectChapter(idx, autoPlay) {
    chapterIdx = (idx + CHAPTERS.length) % CHAPTERS.length;
    elapsed = 0;
    lastStepIdx = -1;
    lastSceneKey = '';
    renderPlaylist();
    renderMarkers();
    renderFrame();
    if (autoPlay) startPlayback();
    else updateControlsUI();
  }

  function init() {
    if (!document.getElementById(PLAYLIST_ID)) return;
    renderPlaylist();
    renderMarkers();
    renderFrame();
    updateControlsUI();

    document.getElementById('wtPlayBtn')?.addEventListener('click', () => {
      if (playing) pausePlayback(); else startPlayback();
    });
    document.getElementById('wtPrevBtn')?.addEventListener('click', () => selectChapter(chapterIdx - 1, true));
    document.getElementById('wtNextBtn')?.addEventListener('click', () => selectChapter(chapterIdx + 1, true));
    document.getElementById('wtAutoBtn')?.addEventListener('click', () => {
      autoNext = !autoNext;
      updateControlsUI();
    });
    document.getElementById('wtJumpCurrentBtn')?.addEventListener('click', () => {
      if (window.MyCardDemo) window.MyCardDemo.openScenario(curChapter().id, true);
    });
    document.querySelectorAll('.wt-speed-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        speed = Number(btn.getAttribute('data-speed'));
        updateControlsUI();
      });
    });

    // Interactive Scrubber (Click + Drag)
    const scrub = document.getElementById('wtScrubber');
    if (scrub) {
      let dragging = false;
      const seek = clientX => {
        const rect = scrub.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        elapsed = ratio * curChapter().duration;
        lastStepIdx = -1;
        renderFrame();
      };
      scrub.addEventListener('pointerdown', e => {
        dragging = true;
        try { scrub.setPointerCapture(e.pointerId); } catch (_) {}
        seek(e.clientX);
      });
      scrub.addEventListener('pointermove', e => { if (dragging) seek(e.clientX); });
      scrub.addEventListener('pointerup', () => { dragging = false; });
      scrub.addEventListener('pointercancel', () => { dragging = false; });
    }

    // Gentle auto-play once scrolled into view
    const section = document.getElementById('walkthrough');
    if (section && 'IntersectionObserver' in window) {
      let autoStarted = false;
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting && !autoStarted) {
            autoStarted = true;
            startPlayback();
          } else if (!entry.isIntersecting && playing) {
            pausePlayback();
          }
        });
      }, { threshold: 0.25 });
      io.observe(section);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
