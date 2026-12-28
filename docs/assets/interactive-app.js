/* ==========================================================================
   MyCard v1.2 — Interactive In-Memory Web App Replica
   Zero persistence (in-memory only), zero external dependencies.
   Mirrors MyCard/MyCard/Models/FlashCard.swift, DeckStore.swift & Views/*.swift
   ========================================================================== */
(function () {
  'use strict';

  const MOUNT_ID = 'mycard-app-mount';
  const SIDEBAR_ID = 'mycard-checklist-mount';

  const THEME_MAP = {
    GREEN: { label: '若草綠', css: 'var(--sage)', hex: '#667D61' },
    AMBER: { label: '柴染黃', css: 'var(--ochre)', hex: '#BD8A52' },
    CYAN:  { label: '鐵紺藍', css: 'var(--slate)', hex: '#546B7D' },
    WHITE: { label: '薄墨灰', css: 'var(--charcoal)', hex: '#4F4C49' },
    RED:   { label: '暗絳紅', css: 'var(--crimson)', hex: '#8C292E' }
  };

  const POS_LIST = [
    { raw: 'n.', label: 'NOUN' },
    { raw: 'v.', label: 'VERB' },
    { raw: 'adj.', label: 'ADJ' },
    { raw: 'adv.', label: 'ADV' },
    { raw: 'pron.', label: 'PRON' },
    { raw: 'prep.', label: 'PREP' },
    { raw: 'conj.', label: 'CONJ' },
    { raw: 'interj.', label: 'INTERJ' }
  ];

  const DIFF_LIST = [
    { raw: 'EASY', label: '簡單', order: 2, cls: 'sage' },
    { raw: 'MEDIUM', label: '中等', order: 1, cls: 'ochre' },
    { raw: 'HARD', label: '挑戰', order: 0, cls: 'crimson' }
  ];

  const SORT_OPTIONS = [
    { id: 'newest', label: '最新建立' },
    { id: 'lowestMastery', label: '最不熟優先' },
    { id: 'hardest', label: '難度最高' },
    { id: 'alphabetical', label: '字首 A-Z' }
  ];

  const LEVEL_LABELS = ['新單字', '初識', '進步中', '熟悉', '熟練', '精通'];
  const MS_DAY = 86400000;

  let uidSeq = 1;
  function nextId(prefix) { return `${prefix}_${uidSeq++}`; }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function posLabel(raw) {
    const f = POS_LIST.find(p => p.raw === raw);
    return f ? f.label : 'NOUN';
  }

  function diffMeta(raw) {
    return DIFF_LIST.find(d => d.raw === raw) || DIFF_LIST[1];
  }

  function startOfDay(date) {
    const d = new Date(date.getTime());
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function isSameDay(a, b) {
    return a && b &&
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }

  function formatZhDate(date) {
    const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return `${date.getMonth() + 1}月${date.getDate()}日 ${days[date.getDay()]}`;
  }

  /* ---------- SRS Helpers (Synced with FlashCard.swift) ---------- */
  function reviewIntervalDays(level) {
    if (level <= 0) return 0;
    if (level === 1) return 1;
    if (level === 2) return 3;
    if (level === 3) return 7;
    if (level === 4) return 14;
    return 30;
  }

  function isDueForReview(card, now = new Date()) {
    if (!card.nextReviewDate) return true;
    return card.nextReviewDate <= now;
  }

  function nextReviewDescription(card, now = new Date()) {
    if (!card.nextReviewDate || card.nextReviewDate <= now) return '今日待複習';
    const diffDays = Math.round((startOfDay(card.nextReviewDate) - startOfDay(now)) / MS_DAY);
    if (diffDays <= 0) return '今日待複習';
    if (diffDays === 1) return '明天複習';
    return `${diffDays} 天後複習`;
  }

  function parseTags(input) {
    const parts = String(input || '').split(/[,，、]/);
    const seen = new Set();
    const out = [];
    for (const raw of parts) {
      const t = raw.trim();
      if (!t) continue;
      const k = t.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(t);
      }
    }
    return out;
  }

  /* ---------- Smart Non-Spoiler Cloze Hint ---------- */
  function buildSmartHint(card) {
    const hints = [];
    const word = (card.word || '').trim();
    const ex = (card.example || '').trim();
    const def = (card.definition || '').trim();
    if (ex && word) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escaped, 'gi');
      const clozed = ex.replace(re, '_____');
      if (clozed !== ex) {
        hints.push(`例句線索：${clozed}`);
      } else {
        hints.push(`例句線索：${ex}`);
      }
    }
    if (def) {
      hints.push(`釋義提示：共 ${def.length} 字（開頭「${def.slice(0, 1)}…」）`);
    }
    if (word.length > 0 && state.study && state.study.mode !== 'standard') {
      hints.push(`單字提示：${word.length} 個字元，首字「${word[0]}」`);
    }
    return hints.length ? hints : ['試著回想詞性與常見搭配用法'];
  }

  /* ---------- Exact Sample Data (from FlashCard.swift) ---------- */
  function createSampleDecks() {
    const now = Date.now();
    const mk = (offsetSec, word, definition, example, partOfSpeech, difficulty, tags, masteryLevel) => ({
      id: nextId('card'),
      word,
      definition,
      example,
      partOfSpeech,
      difficulty,
      tags,
      masteryLevel,
      reviewCount: 0,
      lastReviewed: null,
      nextReviewDate: null,
      createdAt: now - offsetSec * 1000
    });

    return [
      {
        id: nextId('deck'),
        name: 'English Vocabulary',
        description: 'Common English words',
        colorTheme: 'GREEN',
        createdAt: now - 100000,
        cards: [
          mk(80, 'ephemeral', 'Lasting for a very short time', 'The ephemeral beauty of cherry blossoms.', 'adj.', 'HARD', ['literary', 'time'], 2),
          mk(70, 'serendipity', 'The occurrence of events by chance in a happy way', 'It was serendipity that we met at that cafe.', 'n.', 'MEDIUM', ['luck', 'fate'], 3),
          mk(60, 'eloquent', 'Fluent or persuasive in speaking or writing', 'She gave an eloquent speech at the ceremony.', 'adj.', 'MEDIUM', ['speech', 'language'], 4),
          mk(50, 'ubiquitous', 'Present, appearing, or found everywhere', 'Smartphones are ubiquitous in modern life.', 'adj.', 'HARD', ['everywhere'], 1),
          mk(40, 'pragmatic', 'Dealing with things sensibly and realistically', 'We need a pragmatic approach to solve this.', 'adj.', 'MEDIUM', ['practical'], 3),
          mk(30, 'meticulous', 'Showing great attention to detail; very careful', 'She was meticulous in her research.', 'adj.', 'MEDIUM', ['careful', 'detail'], 0),
          mk(20, 'persevere', 'Continue in a course of action despite difficulty', 'You must persevere to achieve your goals.', 'v.', 'EASY', ['determination'], 5),
          mk(10, 'ambiguous', 'Open to more than one interpretation', 'The instructions were ambiguous and confusing.', 'adj.', 'MEDIUM', ['unclear'], 2)
        ]
      },
      {
        id: nextId('deck'),
        name: 'JLPT N3 Vocab',
        description: 'Japanese N3 level vocabulary',
        colorTheme: 'CYAN',
        createdAt: now - 50000,
        cards: [
          mk(35, '経験', 'Experience (けいけん)', '仕事の経験が大切です。', 'n.', 'MEDIUM', ['jlpt', 'n3'], 3),
          mk(25, '複雑', 'Complex, complicated (ふくざつ)', 'この問題は複雑です。', 'adj.', 'HARD', ['jlpt', 'n3'], 1),
          mk(15, '笑顔', 'Smiling face (えがお)', '彼女はいつも笑顔です。', 'n.', 'EASY', ['jlpt', 'n3', 'emotion'], 4)
        ]
      }
    ];
  }

  /* ---------- Multilingual TTS Engine (Web Speech API) ---------- */
  const speech = {
    autoPlay: false,
    isSlow: false,
    isSpeaking: false,
    speakingTimer: null,

    detectLanguage(text, contextText = '') {
      const kanaRe = /[\u3040-\u309F\u30A0-\u30FF]/;
      const hangulRe = /[\uAC00-\uD7AF\u1100-\u11FF]/;
      const cjkRe = /[\u4E00-\u9FFF]/;
      if (kanaRe.test(text) || kanaRe.test(contextText)) return 'ja-JP';
      if (hangulRe.test(text)) return 'ko-KR';
      if (cjkRe.test(text)) return 'zh-TW';
      return 'en-US';
    },

    speak(text, contextText = '') {
      const trimmed = String(text || '').trim();
      if (!trimmed) return;
      const lang = this.detectLanguage(trimmed, contextText);
      const rate = this.isSlow ? 0.75 : 1.0;

      this.isSpeaking = true;
      clearTimeout(this.speakingTimer);
      renderWaveState(true);

      if (typeof window.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') {
        try {
          window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(trimmed);
          utt.lang = lang;
          utt.rate = rate;
          utt.onend = () => { this.isSpeaking = false; renderWaveState(false); };
          utt.onerror = () => { this.isSpeaking = false; renderWaveState(false); };
          window.speechSynthesis.speak(utt);
          this.speakingTimer = setTimeout(() => {
            this.isSpeaking = false;
            renderWaveState(false);
          }, 2800);
        } catch (e) {
          this.speakingTimer = setTimeout(() => {
            this.isSpeaking = false;
            renderWaveState(false);
          }, 900);
        }
      } else {
        showAppToast(`🔊 模擬發音 (${lang} · ${rate}x)`);
        this.speakingTimer = setTimeout(() => {
          this.isSpeaking = false;
          renderWaveState(false);
        }, 900);
      }

      if (state.study && (state.study.mode === 'listening' || this.isSlow)) {
        markTask('modes');
      }
    },

    stop() {
      if (typeof window.speechSynthesis !== 'undefined') {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
      this.isSpeaking = false;
      clearTimeout(this.speakingTimer);
      renderWaveState(false);
    }
  };

  function renderWaveState(active) {
    const root = document.getElementById(MOUNT_ID);
    if (!root) return;
    root.querySelectorAll('.mc-wave-live').forEach(el => el.classList.toggle('active', active));
  }

  /* ---------- Guided Checklist State ---------- */
  const TASKS = [
    { id: 'srs',    label: '進行一次 SRS 今日到期複習',     jump: 'srs' },
    { id: 'hint',   label: '查看挖空提示並翻卡評分 / Undo', jump: 'flip-undo' },
    { id: 'modes',  label: '切換反向／聽力模式或慢速發音', jump: 'modes-tts' },
    { id: 'add',    label: '新增單字（體驗防呆與連續建卡）', jump: 'add-card' },
    { id: 'search', label: '使用跨庫搜尋、排序或標籤篩選', jump: 'search-filter' },
    { id: 'stats',  label: '點擊統計長條圖檢視掌握度佔比', jump: 'stats-theme' }
  ];

  /* ---------- Central In-Memory App State ---------- */
  let state = null;
  let toastTimer = null;

  function createInitialState() {
    return {
      decks: createSampleDecks(),
      stats: {
        totalReviews: 0,
        correctCount: 0,
        incorrectCount: 0,
        currentStreak: 0,
        lastStudied: null
      },
      tab: 'home',              // 'home' | 'decks' | 'stats'
      activeDeckId: null,       // DeckDetailView when in decks tab
      highlightedCardId: null,
      expandedCardId: null,
      deckSearch: '',
      cardSearch: '',
      sortOption: 'newest',
      selectedTag: null,
      selectedLevel: null,
      sheet: null,              // null | { type: 'study'|'addDeck'|'editDeck'|'addCard'|'editCard', ... }
      study: null,
      form: null,
      alert: null,              // null | { title, msg, confirmLabel, onConfirm }
      banner: null,
      toast: null,
      expandedFrame: false,
      completedTasks: new Set()
    };
  }

  function markTask(id) {
    if (!state.completedTasks.has(id)) {
      state.completedTasks.add(id);
      renderChecklist();
    }
  }

  function showAppToast(msg) {
    state.toast = msg;
    clearTimeout(toastTimer);
    renderToastOnly();
    toastTimer = setTimeout(() => {
      state.toast = null;
      renderToastOnly();
    }, 2000);
  }

  function renderToastOnly() {
    const root = document.getElementById(MOUNT_ID);
    if (!root) return;
    let el = root.querySelector('.mc-app-toast');
    if (state.toast) {
      if (!el) {
        el = document.createElement('div');
        el.className = 'mc-app-toast';
        root.appendChild(el);
      }
      el.textContent = state.toast;
    } else if (el) {
      el.remove();
    }
  }

  /* ---------- Store Computed Getters ---------- */
  function allCards() {
    return state.decks.flatMap(d => d.cards.map(c => ({ card: c, deck: d })));
  }
  function deckMastered(deck) {
    return deck.cards.filter(c => c.masteryLevel >= 4).length;
  }
  function deckDue(deck) {
    return deck.cards.filter(c => isDueForReview(c));
  }
  function totalCards() {
    return state.decks.reduce((s, d) => s + d.cards.length, 0);
  }
  function totalMastered() {
    return state.decks.reduce((s, d) => s + deckMastered(d), 0);
  }
  function totalDue() {
    return state.decks.reduce((s, d) => s + deckDue(d).length, 0);
  }
  function overallProgress() {
    const t = totalCards();
    return t > 0 ? (totalMastered() / t) * 100 : 0;
  }
  function accuracy() {
    return state.stats.totalReviews > 0
      ? (state.stats.correctCount / state.stats.totalReviews) * 100
      : 0;
  }
  function effectiveStreak() {
    const s = state.stats;
    if (s.currentStreak <= 0 || !s.lastStudied) return 0;
    const now = new Date();
    const yest = new Date(now.getTime() - MS_DAY);
    if (isSameDay(s.lastStudied, now) || isSameDay(s.lastStudied, yest)) return s.currentStreak;
    return 0;
  }
  function findDeck(id) {
    return state.decks.find(d => d.id === id) || null;
  }
  function findCardInDeck(deckId, cardId) {
    const d = findDeck(deckId);
    if (!d) return null;
    return d.cards.find(c => c.id === cardId) || null;
  }

  /* ---------- Store Mutations ---------- */
  function recordReview(cardId, deckId, correct) {
    const card = findCardInDeck(deckId, cardId);
    if (!card) return null;
    const now = new Date();
    const snapshot = {
      cardId,
      deckId,
      wasCorrect: correct,
      prevMastery: card.masteryLevel,
      prevReviewCount: card.reviewCount,
      prevLastReviewed: card.lastReviewed,
      prevNextReviewDate: card.nextReviewDate,
      prevStreak: state.stats.currentStreak,
      prevLastStudied: state.stats.lastStudied
    };

    card.reviewCount += 1;
    card.lastReviewed = now;
    if (correct) {
      card.masteryLevel = Math.min(5, card.masteryLevel + 1);
      const days = reviewIntervalDays(card.masteryLevel);
      const base = startOfDay(now);
      card.nextReviewDate = new Date(base.getTime() + days * MS_DAY);
      state.stats.correctCount += 1;
    } else {
      card.masteryLevel = Math.max(0, card.masteryLevel - 1);
      card.nextReviewDate = now;
      state.stats.incorrectCount += 1;
    }

    if (state.stats.lastStudied) {
      const yest = new Date(now.getTime() - MS_DAY);
      if (isSameDay(state.stats.lastStudied, now)) {
        state.stats.currentStreak = Math.max(1, state.stats.currentStreak);
      } else if (isSameDay(state.stats.lastStudied, yest)) {
        state.stats.currentStreak += 1;
      } else {
        state.stats.currentStreak = 1;
      }
    } else {
      state.stats.currentStreak = 1;
    }
    state.stats.totalReviews += 1;
    state.stats.lastStudied = now;
    return snapshot;
  }

  function undoReviewRecord(snap) {
    const card = findCardInDeck(snap.deckId, snap.cardId);
    if (!card) return;
    card.masteryLevel = snap.prevMastery;
    card.reviewCount = snap.prevReviewCount;
    card.lastReviewed = snap.prevLastReviewed;
    card.nextReviewDate = snap.prevNextReviewDate;
    if (snap.wasCorrect) state.stats.correctCount = Math.max(0, state.stats.correctCount - 1);
    else state.stats.incorrectCount = Math.max(0, state.stats.incorrectCount - 1);
    state.stats.totalReviews = Math.max(0, state.stats.totalReviews - 1);
    state.stats.currentStreak = snap.prevStreak;
    state.stats.lastStudied = snap.prevLastStudied;
  }

  /* ---------- Study Session Actions ---------- */
  function startStudy(deckId, initialScope, opts = {}) {
    const scope = initialScope || (deckId ? 'all' : 'due');
    const mode = opts.mode || 'standard';
    state.sheet = { type: 'study' };
    state.study = {
      deckId: deckId || null,
      scope,
      mode,
      menuOpen: false,
      isRetryMissed: false,
      cards: [],
      index: 0,
      flipped: false,
      showHint: false,
      correct: 0,
      incorrect: 0,
      missed: [],
      history: [],
      finished: false
    };
    rebuildStudyQueue(opts.preserveOrder);
    if (scope === 'due') markTask('srs');
    if (mode !== 'standard') markTask('modes');
    render();
    if ((speech.autoPlay || mode === 'listening') && state.study.cards[0]) {
      const first = state.study.cards[0];
      setTimeout(() => speech.speak(first.card.word, first.card.example), 260);
    }
  }

  function getStudySourceItems() {
    if (state.study.deckId) {
      const d = findDeck(state.study.deckId);
      return d ? d.cards.map(c => ({ card: c, deckId: d.id, deckName: d.name, theme: d.colorTheme })) : [];
    }
    return state.decks.flatMap(d => d.cards.map(c => ({ card: c, deckId: d.id, deckName: d.name, theme: d.colorTheme })));
  }

  function rebuildStudyQueue(preserveOrder) {
    const st = state.study;
    const src = getStudySourceItems();
    let pool;
    if (st.scope === 'due') pool = src.filter(it => isDueForReview(it.card));
    else if (st.scope === 'unmastered') pool = src.filter(it => it.card.masteryLevel < 4);
    else pool = src.slice();

    if (!preserveOrder) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    st.cards = pool;
    st.index = 0;
    st.flipped = false;
    st.showHint = false;
    st.correct = 0;
    st.incorrect = 0;
    st.missed = [];
    st.history = [];
    st.finished = false;
    st.isRetryMissed = false;
  }

  function markStudyCard(correct) {
    const st = state.study;
    if (!st || st.finished) return;
    const item = st.cards[st.index];
    if (!item) return;

    const snap = recordReview(item.card.id, item.deckId, correct);
    st.history.push({ index: st.index, item, snap });
    if (correct) st.correct += 1;
    else {
      st.incorrect += 1;
      if (!st.missed.some(m => m.card.id === item.card.id)) st.missed.push(item);
    }

    if (st.scope === 'due') markTask('srs');

    if (st.index + 1 >= st.cards.length) {
      st.finished = true;
      st.flipped = false;
      st.showHint = false;
      speech.stop();
    } else {
      st.index += 1;
      st.flipped = false;
      st.showHint = false;
      const next = st.cards[st.index];
      if (next && (speech.autoPlay || st.mode === 'listening')) {
        setTimeout(() => speech.speak(next.card.word, next.card.example), 260);
      }
    }
    render();
  }

  function undoStudyStep() {
    const st = state.study;
    if (!st || !st.history.length || st.finished) return;
    const last = st.history.pop();
    undoReviewRecord(last.snap);
    if (last.snap.wasCorrect) st.correct = Math.max(0, st.correct - 1);
    else {
      st.incorrect = Math.max(0, st.incorrect - 1);
      st.missed = st.missed.filter(m => m.card.id !== last.item.card.id);
    }
    st.index = last.index;
    st.flipped = true;
    st.showHint = false;
    markTask('hint');
    showAppToast('已還原上一張評分 ↩');
    render();
  }

  /* ---------- Renderers ---------- */
  function renderDots(level, accent) {
    let html = '<span class="mc-dots">';
    for (let i = 0; i < 5; i++) {
      html += `<i style="background:${i < level ? accent : 'var(--border)'}"></i>`;
    }
    return html + '</span>';
  }

  function renderHomeView() {
    const streak = effectiveStreak();
    const tCards = totalCards();
    const tMast = totalMastered();
    const prog = overallProgress();
    const acc = accuracy();
    const dueCount = totalDue();
    const dueDecks = state.decks
      .map(d => ({ deck: d, count: deckDue(d).length }))
      .filter(x => x.count > 0)
      .sort((a, b) => b.count - a.count);

    let dueSubtitle = '所有單字皆在記憶有效期內';
    if (dueDecks.length === 1) {
      dueSubtitle = `「${escapeHtml(dueDecks[0].deck.name)}」有 ${dueCount} 張已達複習時點`;
    } else if (dueDecks.length > 1) {
      dueSubtitle = `共 ${dueDecks.length} 本單字庫、${dueCount} 張單字待複習`;
    }

    const dueBannerHtml = tCards > 0 ? `
      <div class="mc-card">
        <div class="mc-due-head">
          <div class="mc-due-icon ${dueCount > 0 ? '' : 'done'}">${dueCount > 0 ? '⏰' : '✓'}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-size:13.5px;font-weight:600;">${dueCount > 0 ? '今日到期複習' : '今日複習目標已完成'}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);">${dueSubtitle}</div>
          </div>
          ${dueDecks.length === 1 ? `
            <button class="mc-pill-btn primary" type="button" data-action="start-due" data-deck-id="${dueDecks[0].deck.id}">開始</button>
          ` : dueDecks.length > 1 ? `
            <button class="mc-pill-btn" type="button" data-action="start-due" data-deck-id="">全部一起</button>
          ` : ''}
        </div>
        ${dueDecks.length > 1 ? `
          <div class="mc-due-list">
            ${dueDecks.map(({ deck, count }) => {
              const t = THEME_MAP[deck.colorTheme] || THEME_MAP.GREEN;
              return `
                <button class="mc-due-row" type="button" data-action="start-due" data-deck-id="${deck.id}">
                  <span class="mc-due-stripe" style="background:${t.css};"></span>
                  <span style="flex:1;font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(deck.name)}</span>
                  <span class="mc-due-count">${count} 張</span>
                  <span style="color:var(--text-muted);font-size:12px;">›</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    ` : '';

    const quickDecksHtml = state.decks.length ? state.decks.slice(0, 4).map(deck => {
      const t = THEME_MAP[deck.colorTheme] || THEME_MAP.GREEN;
      const dCount = deckDue(deck).length;
      const mCount = deckMastered(deck);
      return `
        <button class="mc-deck-row" type="button" data-action="start-deck-study" data-deck-id="${deck.id}">
          <span class="mc-dot" style="background:${t.css};"></span>
          <div style="flex:1;min-width:0;">
            <div style="font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(deck.name)}</div>
            <div style="display:flex;align-items:center;gap:6px;margin-top:2px;">
              <span style="font-size:11px;color:var(--text-secondary);">掌握 ${mCount} / ${deck.cards.length} 張</span>
              ${dCount > 0 ? `<span class="mc-due-count" style="font-size:10px;padding:1px 6px;">待複習 ${dCount}</span>` : ''}
            </div>
          </div>
          <span style="color:var(--text-muted);font-size:15px;">›</span>
        </button>
      `;
    }).join('') : `
      <div class="mc-card" style="text-align:center;padding:24px 16px;">
        <div style="font-size:26px;margin-bottom:6px;">📥</div>
        <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">目前尚無單字庫</div>
        <div style="display:flex;gap:8px;justify-content:center;">
          <button class="mc-pill-btn primary" type="button" data-action="open-add-deck">建立單字庫</button>
          <button class="mc-pill-btn" type="button" data-action="restore-samples">載入範例</button>
        </div>
      </div>
    `;

    return `
      <div class="mc-header">
        <div>
          <div class="mc-date">${escapeHtml(formatZhDate(new Date()))}</div>
          <div class="mc-page-title">今日學習</div>
        </div>
        ${streak > 0 ? `<span class="mc-streak-pill">🔥 連續 ${streak} 天</span>` : ''}
      </div>

      <div class="mc-card">
        <div class="mc-card-head">
          <span class="mc-card-title">學習進度</span>
          <span style="font-size:12px;color:var(--text-secondary);">${tMast} / ${tCards} 張</span>
        </div>
        <div class="mc-pbar"><i style="width:${prog.toFixed(1)}%;"></i></div>
        <div class="mc-metrics-4">
          <div><div class="mc-m-val">${state.decks.length}</div><div class="mc-m-lbl">單字庫</div></div>
          <div><div class="mc-m-val">${tCards}</div><div class="mc-m-lbl">總卡片數</div></div>
          <div><div class="mc-m-val">${Math.round(prog)}%</div><div class="mc-m-lbl">掌握率</div></div>
          <div><div class="mc-m-val">${Math.round(acc)}%</div><div class="mc-m-lbl">正確率</div></div>
        </div>
      </div>

      ${dueBannerHtml}

      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <span style="font-size:14px;font-weight:600;">快速複習</span>
        <button type="button" data-action="go-tab" data-tab="decks" style="background:none;border:none;color:var(--slate);font-size:12px;font-weight:600;cursor:pointer;">管理單字庫 ›</button>
      </div>
      ${quickDecksHtml}
    `;
  }

  function renderDeckListView() {
    const q = state.deckSearch.trim().toLowerCase();
    const filteredDecks = q ? state.decks.filter(d =>
      d.name.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.cards.some(c =>
        c.word.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q) ||
        c.tags.some(tg => tg.toLowerCase().includes(q))
      )
    ) : state.decks;

    const globalMatches = [];
    if (q) {
      for (const d of state.decks) {
        for (const c of d.cards) {
          if (c.word.toLowerCase().includes(q) ||
              c.definition.toLowerCase().includes(q) ||
              c.tags.some(tg => tg.toLowerCase().includes(q))) {
            globalMatches.push({ deck: d, card: c });
          }
        }
      }
    }

    const decksHtml = filteredDecks.map(d => {
      const t = THEME_MAP[d.colorTheme] || THEME_MAP.GREEN;
      const pct = d.cards.length ? (deckMastered(d) / d.cards.length) * 100 : 0;
      const dDue = deckDue(d).length;
      return `
        <button class="mc-deck-row" type="button" data-action="open-deck" data-deck-id="${d.id}" style="flex-direction:column;align-items:stretch;gap:8px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="mc-dot" style="background:${t.css};"></span>
            <div style="flex:1;min-width:0;">
              <div style="font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(d.name)}</div>
              ${d.description ? `<div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(d.description)}</div>` : ''}
            </div>
            ${dDue > 0 ? `<span class="mc-due-count">到期 ${dDue}</span>` : ''}
            <span style="color:var(--text-muted);font-size:15px;">›</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="mc-pbar thin" style="flex:1;"><i style="width:${pct.toFixed(1)}%;background:${t.css};"></i></div>
            <span style="font-size:11px;color:var(--text-secondary);white-space:nowrap;">${deckMastered(d)} / ${d.cards.length} 張</span>
          </div>
        </button>
      `;
    }).join('');

    const matchesHtml = globalMatches.length ? `
      <div style="margin-top:12px;">
        <div style="font-size:12px;font-weight:600;color:var(--text-secondary);margin-bottom:8px;">符合的單字 (${globalMatches.length})</div>
        ${globalMatches.map(({ deck, card }) => {
          const t = THEME_MAP[deck.colorTheme] || THEME_MAP.GREEN;
          return `
            <div class="mc-card-row" style="display:flex;align-items:center;gap:9px;cursor:pointer;" data-action="jump-card" data-deck-id="${deck.id}" data-card-id="${card.id}">
              <button class="mc-speak-btn" type="button" data-action="speak" data-text="${escapeHtml(card.word)}" data-ctx="${escapeHtml(card.example)}" title="朗讀" style="color:${t.css};">🔊</button>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <span style="font-size:13.5px;font-weight:600;">${escapeHtml(card.word)}</span>
                  <span class="mc-badge" style="font-size:10px;padding:1px 6px;">${escapeHtml(deck.name)}</span>
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(card.definition)}</div>
              </div>
              <span style="color:var(--text-muted);font-size:14px;">›</span>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    const emptyHtml = (!filteredDecks.length && !globalMatches.length) ? `
      <div class="mc-card" style="text-align:center;padding:30px 16px;margin-top:10px;">
        <div style="font-size:28px;margin-bottom:8px;">📥</div>
        <div style="font-size:13.5px;font-weight:600;margin-bottom:4px;">${q ? '尚無符合搜尋的單字庫或單字' : '尚無單字庫'}</div>
        <div style="font-size:11.5px;color:var(--text-secondary);margin-bottom:14px;">${q ? '試著清除關鍵字或改用其他字詞搜尋' : '建立你的第一本單字庫，或重新載入範例資料'}</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button class="mc-pill-btn primary" type="button" data-action="open-add-deck">建立單字庫</button>
          ${!state.decks.length ? `<button class="mc-pill-btn" type="button" data-action="restore-samples">載入範例字卡庫</button>` : ''}
        </div>
      </div>
    ` : '';

    return `
      <div class="mc-header">
        <div>
          <div class="mc-date">共 ${state.decks.length} 本單字庫 · ${totalCards()} 張</div>
          <div class="mc-page-title">單字庫</div>
        </div>
        <button class="mc-pill-btn primary" type="button" data-action="open-add-deck">＋ 新增</button>
      </div>

      <div class="mc-search-wrap">
        <span class="mc-search-ico">🔍</span>
        <input class="mc-search" id="mcDeckSearchInput" type="text" placeholder="搜尋單字庫、單字或 #標籤..." value="${escapeHtml(state.deckSearch)}">
        ${state.deckSearch ? `<button class="mc-search-clear" type="button" data-action="clear-deck-search">✕</button>` : ''}
      </div>

      ${decksHtml}
      ${matchesHtml}
      ${emptyHtml}
    `;
  }

  function renderDeckDetailView(deck) {
    const t = THEME_MAP[deck.colorTheme] || THEME_MAP.GREEN;
    const allTags = Array.from(new Set(deck.cards.flatMap(c => c.tags))).sort();
    const q = state.cardSearch.trim().toLowerCase();

    let list = deck.cards.slice();
    if (state.selectedTag) {
      list = list.filter(c => c.tags.includes(state.selectedTag));
    }
    if (q) {
      list = list.filter(c =>
        c.word.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q) ||
        c.example.toLowerCase().includes(q) ||
        c.tags.some(tg => tg.toLowerCase().includes(q))
      );
    }

    if (state.sortOption === 'newest') {
      list.sort((a, b) => b.createdAt - a.createdAt);
    } else if (state.sortOption === 'lowestMastery') {
      list.sort((a, b) => a.masteryLevel !== b.masteryLevel ? a.masteryLevel - b.masteryLevel : b.createdAt - a.createdAt);
    } else if (state.sortOption === 'hardest') {
      list.sort((a, b) => {
        const oa = diffMeta(a.difficulty).order;
        const ob = diffMeta(b.difficulty).order;
        return oa !== ob ? oa - ob : a.masteryLevel - b.masteryLevel;
      });
    } else if (state.sortOption === 'alphabetical') {
      list.sort((a, b) => a.word.localeCompare(b.word));
    }

    const pct = deck.cards.length ? (deckMastered(deck) / deck.cards.length) * 100 : 0;

    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:10px;">
        <button class="mc-pill-btn" type="button" data-action="back-decks">‹ 單字庫</button>
        <div style="display:flex;gap:6px;">
          <button class="mc-pill-btn" type="button" data-action="open-add-card" data-deck-id="${deck.id}">＋ 單字</button>
          ${deck.cards.length ? `<button class="mc-pill-btn primary" type="button" data-action="start-deck-study" data-deck-id="${deck.id}">▶ 開始學習</button>` : ''}
        </div>
      </div>

      <div class="mc-card" style="padding:13px 14px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span class="mc-dot" style="background:${t.css};"></span>
          <span style="font-size:16.5px;font-weight:600;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(deck.name)}</span>
          <button class="mc-pill-btn" type="button" data-action="open-edit-deck" data-deck-id="${deck.id}" style="padding:3px 8px;font-size:11px;">編輯</button>
        </div>
        ${deck.description ? `<div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px;">${escapeHtml(deck.description)}</div>` : ''}
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="mc-pbar thin" style="flex:1;"><i style="width:${pct.toFixed(1)}%;background:${t.css};"></i></div>
          <span style="font-size:11px;color:var(--text-secondary);white-space:nowrap;">${deckMastered(deck)} / ${deck.cards.length} 精通 (${Math.round(pct)}%)</span>
        </div>
      </div>

      <div style="display:flex;gap:7px;margin-bottom:8px;">
        <div class="mc-search-wrap" style="flex:1;margin-bottom:0;">
          <span class="mc-search-ico">🔍</span>
          <input class="mc-search" id="mcCardSearchInput" type="text" placeholder="搜尋單字或例句..." value="${escapeHtml(state.cardSearch)}">
          ${state.cardSearch ? `<button class="mc-search-clear" type="button" data-action="clear-card-search">✕</button>` : ''}
        </div>
        <select id="mcSortSelect" aria-label="排序方式" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:0 8px;font-size:11.5px;color:var(--text-primary);font-family:inherit;cursor:pointer;">
          ${SORT_OPTIONS.map(o => `<option value="${o.id}" ${state.sortOption === o.id ? 'selected' : ''}>${o.label}</option>`).join('')}
        </select>
      </div>

      ${allTags.length ? `
        <div class="mc-tag-row" style="margin-bottom:10px;">
          <button class="mc-tag-chip ${!state.selectedTag ? 'active' : ''}" type="button" data-action="filter-tag" data-tag="">全部</button>
          ${allTags.map(tg => `
            <button class="mc-tag-chip ${state.selectedTag === tg ? 'active' : ''}" type="button" data-action="filter-tag" data-tag="${escapeHtml(tg)}">#${escapeHtml(tg)}</button>
          `).join('')}
        </div>
      ` : ''}

      ${list.length ? list.map(card => {
        const exp = state.expandedCardId === card.id;
        const hl = state.highlightedCardId === card.id;
        const dm = diffMeta(card.difficulty);
        const srsText = nextReviewDescription(card);
        const isDue = isDueForReview(card);
        return `
          <div class="mc-card-row ${hl ? 'highlight' : ''}">
            <div class="mc-card-row-head" data-action="toggle-card" data-card-id="${card.id}">
              <button class="mc-speak-btn" type="button" data-action="speak" data-text="${escapeHtml(card.word)}" data-ctx="${escapeHtml(card.example)}" title="發音">🔊</button>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                  <span style="font-size:14.5px;font-weight:600;">${escapeHtml(card.word)}</span>
                  <span class="mc-badge" style="font-size:9.5px;padding:1px 6px;">${posLabel(card.partOfSpeech)}</span>
                  <span class="mc-badge ${dm.cls}" style="font-size:9.5px;padding:1px 6px;">${dm.label}</span>
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;${exp ? '' : 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'}">${escapeHtml(card.definition)}</div>
              </div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
                ${renderDots(card.masteryLevel, t.css)}
                <span style="font-size:9.5px;color:${isDue ? 'var(--crimson)' : 'var(--text-muted)'};">${srsText}</span>
              </div>
            </div>
            ${exp ? `
              <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:12px;">
                ${card.example ? `
                  <div style="display:flex;align-items:flex-start;gap:7px;background:var(--bg);padding:8px 10px;border-radius:8px;margin-bottom:8px;">
                    <span style="flex:1;color:var(--text-secondary);">${escapeHtml(card.example)}</span>
                    <button class="mc-speak-btn" type="button" data-action="speak" data-text="${escapeHtml(card.example)}" data-ctx="${escapeHtml(card.example)}" style="width:24px;height:24px;font-size:11px;">🔊</button>
                  </div>
                ` : ''}
                ${card.tags.length ? `
                  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:9px;">
                    ${card.tags.map(tg => `<button class="mc-tag-chip" type="button" data-action="filter-tag" data-tag="${escapeHtml(tg)}">#${escapeHtml(tg)}</button>`).join('')}
                  </div>
                ` : ''}
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:10.5px;color:var(--text-muted);">Lv.${card.masteryLevel} · 已複習 ${card.reviewCount} 次</span>
                  <div style="display:flex;gap:6px;">
                    <button class="mc-pill-btn" type="button" data-action="open-edit-card" data-deck-id="${deck.id}" data-card-id="${card.id}" style="padding:3px 9px;font-size:11px;">編輯</button>
                    <button class="mc-pill-btn" type="button" data-action="ask-delete-card" data-deck-id="${deck.id}" data-card-id="${card.id}" style="padding:3px 9px;font-size:11px;color:var(--crimson);">刪除</button>
                  </div>
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }).join('') : `
        <div class="mc-card" style="text-align:center;padding:24px 16px;">
          <div style="font-size:13px;color:var(--text-secondary);">沒有符合條件的單字卡</div>
        </div>
      `}
    `;
  }

  function renderStatsView() {
    const s = state.stats;
    const streak = effectiveStreak();
    const cards = allCards().map(x => x.card);
    const levels = [0, 1, 2, 3, 4, 5].map(lv => cards.filter(c => c.masteryLevel === lv).length);
    const maxCount = Math.max(...levels, 1);
    const prog = overallProgress();
    const acc = accuracy();

    const achList = [
      { title: '初試啼聲', desc: '完成首次單字複習', unlocked: s.totalReviews >= 1 },
      { title: '持之以恆', desc: '累計複習超過 10 次', unlocked: s.totalReviews >= 10 },
      { title: '熟能生巧', desc: '累計複習超過 50 次', unlocked: s.totalReviews >= 50 },
      { title: '精通起步', desc: '成功精通第 1 個單字', unlocked: totalMastered() >= 1 },
      { title: '詞彙達人', desc: '成功精通 5 個單字', unlocked: totalMastered() >= 5 },
      { title: '多元庫藏', desc: '建立 2 個以上的單字庫', unlocked: state.decks.length >= 2 },
      { title: '詞彙庫收藏家', desc: '累積建檔 20 個以上單字', unlocked: totalCards() >= 20 }
    ];

    const sel = state.selectedLevel;
    const selCount = sel !== null ? levels[sel] : 0;
    const selPct = totalCards() > 0 ? (selCount / totalCards()) * 100 : 0;
    const barColor = lv => lv >= 4 ? 'var(--sage)' : (lv >= 2 ? 'var(--ochre)' : 'var(--surface-2)');

    return `
      <div class="mc-header">
        <div>
          <div class="mc-date">學習成果</div>
          <div class="mc-page-title">學習統計</div>
        </div>
        ${streak > 0 ? `<span class="mc-streak-pill">🔥 連續 ${streak} 天</span>` : ''}
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span class="mc-card-title">總覽數據</span></div>
        <div class="mc-metrics-6">
          <div><div class="mc-m6-lbl">單字庫</div><div class="mc-m6-val">${state.decks.length}</div></div>
          <div><div class="mc-m6-lbl">總單字卡</div><div class="mc-m6-val">${totalCards()}</div></div>
          <div><div class="mc-m6-lbl">已精通</div><div class="mc-m6-val">${totalMastered()}</div></div>
          <div><div class="mc-m6-lbl">複習次數</div><div class="mc-m6-val">${s.totalReviews}</div></div>
          <div><div class="mc-m6-lbl">答對次數</div><div class="mc-m6-val" style="color:var(--sage);">${s.correctCount}</div></div>
          <div><div class="mc-m6-lbl">加強次數</div><div class="mc-m6-val" style="color:var(--crimson);">${s.incorrectCount}</div></div>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span style="color:var(--text-secondary);">整體掌握度</span>
            <strong>${Math.round(prog)}%</strong>
          </div>
          <div class="mc-pbar"><i style="width:${prog.toFixed(1)}%;"></i></div>
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span style="color:var(--text-secondary);">複習正確率</span>
            <strong style="color:var(--sage);">${acc.toFixed(1)}%</strong>
          </div>
        </div>
      </div>

      <div class="mc-card">
        <div class="mc-card-head" style="margin-bottom:4px;">
          <span class="mc-card-title">掌握度分佈</span>
          <span style="font-size:10.5px;color:var(--text-muted);">輕點長條查看詳細</span>
        </div>
        <div class="mc-barchart">
          ${levels.map((cnt, lv) => {
            const h = Math.max(8, Math.round((cnt / maxCount) * 78));
            const isSel = sel === lv;
            return `
              <button class="mc-bar-col ${isSel ? 'selected' : ''}" type="button" data-action="select-level" data-level="${lv}">
                <span class="mc-bar-num">${cnt}</span>
                <span class="mc-bar-rect" style="height:${h}px;background:${barColor(lv)};"></span>
                <span class="mc-bar-lbl">Lv.${lv}</span>
              </button>
            `;
          }).join('')}
        </div>
        ${sel !== null ? `
          <div style="margin-top:10px;padding:8px 10px;background:var(--surface-2);border-radius:8px;font-size:11.5px;display:flex;align-items:center;gap:7px;">
            <span class="mc-dot" style="background:${barColor(sel)};border:1px solid var(--border);"></span>
            <span><strong>等級 ${sel}（${LEVEL_LABELS[sel]}）</strong> • ${selCount} 張單字（佔比 ${selPct.toFixed(1)}%）</span>
          </div>
        ` : `
          <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-muted);margin-top:8px;">
            <span>Lv.0: 新單字</span><span>Lv.3: 熟悉</span><span>Lv.5: 精通</span>
          </div>
        `}
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span class="mc-card-title">單字庫掌握狀況</span></div>
        ${state.decks.map(d => {
          const t = THEME_MAP[d.colorTheme] || THEME_MAP.GREEN;
          const pct = d.cards.length ? (deckMastered(d) / d.cards.length) * 100 : 0;
          return `
            <div style="margin-bottom:9px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                <span style="display:flex;align-items:center;gap:6px;font-weight:500;">
                  <span class="mc-dot" style="background:${t.css};width:6px;height:6px;"></span>
                  ${escapeHtml(d.name)}
                </span>
                <span style="color:var(--text-secondary);">${deckMastered(d)} / ${d.cards.length} 張</span>
              </div>
              <div class="mc-pbar thin"><i style="width:${pct.toFixed(1)}%;background:${t.css};"></i></div>
            </div>
          `;
        }).join('') || '<div style="font-size:12px;color:var(--text-muted);">尚無單字庫資料</div>'}
      </div>

      <div class="mc-card">
        <div class="mc-card-head"><span class="mc-card-title">學習成就 (${achList.filter(a => a.unlocked).length}/${achList.length})</span></div>
        ${achList.map(a => `
          <div class="mc-ach-row ${a.unlocked ? 'unlocked' : ''}">
            <div class="mc-ach-ico">${a.unlocked ? '★' : '🔒'}</div>
            <div style="flex:1;">
              <div style="font-size:12.5px;font-weight:600;color:${a.unlocked ? 'var(--text-primary)' : 'var(--text-muted)'};">${a.title}</div>
              <div style="font-size:11px;color:var(--text-secondary);">${a.desc}</div>
            </div>
            ${a.unlocked ? '<span class="mc-badge ochre" style="font-size:10px;">已解鎖</span>' : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderStudySheet() {
    const st = state.study;
    const deck = st.deckId ? findDeck(st.deckId) : null;
    const accent = deck ? (THEME_MAP[deck.colorTheme] || THEME_MAP.GREEN).css : 'var(--crimson)';
    const title = deck ? deck.name : '今日待複習';
    const src = getStudySourceItems();
    const dueCnt = src.filter(x => isDueForReview(x.card)).length;
    const unmCnt = src.filter(x => x.card.masteryLevel < 4).length;

    const total = st.finished ? Math.max(st.cards.length, st.correct + st.incorrect) : st.cards.length;
    const shownIdx = st.finished ? total : (st.cards.length ? Math.min(st.index + 1, st.cards.length) : 0);
    const ratio = st.finished ? 100 : (st.cards.length ? (st.index / st.cards.length) * 100 : 0);

    const modeLabels = { standard: '標準', reverse: '反向', listening: '聽力' };
    const modeIcons  = { standard: '🗂', reverse: '⇄', listening: '🎧' };

    const headerHtml = `
      <div class="mc-study-top">
        <div class="mc-study-row">
          <div style="min-width:0;flex:1;">
            <div style="font-size:14.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(title)}</div>
            <div style="display:flex;align-items:center;gap:6px;margin-top:2px;">
              <span style="font-size:11px;color:var(--text-secondary);">${shownIdx} / ${total}</span>
              ${(st.correct || st.incorrect) ? `
                <span class="mc-badge" style="font-size:10px;padding:1px 6px;">
                  <span style="color:var(--sage);">✓ ${st.correct}</span>
                  <span style="color:var(--crimson);margin-left:4px;">✕ ${st.incorrect}</span>
                </span>
              ` : ''}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
            ${(st.history.length && !st.finished) ? `
              <button class="mc-pill-btn" type="button" data-action="study-undo" style="padding:4px 8px;font-size:11px;" title="返回上一張">↩ 上一步</button>
            ` : ''}
            ${!st.finished ? `
              <div class="mc-study-menu-wrap">
                <button class="mc-pill-btn" type="button" data-action="toggle-study-menu" style="padding:4px 8px;font-size:11px;color:${st.mode === 'standard' ? 'var(--text-secondary)' : accent};">
                  ${modeIcons[st.mode]} ${modeLabels[st.mode]}
                </button>
                ${st.menuOpen ? `
                  <div class="mc-study-popover">
                    <div class="mc-pop-hdr">練習模式</div>
                    ${[
                      { id: 'standard', label: '標準模式（單字→釋義）' },
                      { id: 'reverse', label: '反向測驗（釋義→單字）' },
                      { id: 'listening', label: '聽力模式（聽音辨字）' }
                    ].map(m => `
                      <button class="mc-pop-item ${st.mode === m.id ? 'active' : ''}" type="button" data-action="set-study-mode" data-mode="${m.id}">
                        <span>${m.label}</span>${st.mode === m.id ? '<span>✓</span>' : ''}
                      </button>
                    `).join('')}
                    <div class="mc-pop-hdr" style="margin-top:4px;border-top:1px solid var(--border);padding-top:6px;">語音語速</div>
                    <button class="mc-pop-item ${speech.isSlow ? 'active' : ''}" type="button" data-action="toggle-slow-speech">
                      <span>🐢 慢速發音 (0.75x)</span><span>${speech.isSlow ? '開' : '關'}</span>
                    </button>
                  </div>
                ` : ''}
              </div>
            ` : ''}
            <button class="mc-speak-btn" type="button" data-action="toggle-autoplay" title="${speech.autoPlay ? '關閉自動發音' : '開啟自動發音'}" style="color:${speech.autoPlay ? accent : 'var(--text-muted)'};">
              ${speech.autoPlay ? '🔊' : '🔇'}
            </button>
            <button class="mc-speak-btn" type="button" data-action="close-sheet" title="關閉">✕</button>
          </div>
        </div>
        <div class="mc-pbar thin" style="margin-top:8px;"><i style="width:${ratio.toFixed(1)}%;background:${accent};"></i></div>
        ${!st.finished ? `
          <div class="mc-scope-bar">
            <button class="mc-scope-pill ${st.scope === 'due' ? 'active' : ''}" type="button" data-action="set-study-scope" data-scope="due">今日到期 (${dueCnt})</button>
            <button class="mc-scope-pill ${st.scope === 'unmastered' ? 'active' : ''}" type="button" data-action="set-study-scope" data-scope="unmastered">待加強 (${unmCnt})</button>
            <button class="mc-scope-pill ${st.scope === 'all' ? 'active' : ''}" type="button" data-action="set-study-scope" data-scope="all">全部 (${src.length})</button>
          </div>
        ` : ''}
      </div>
    `;

    let bodyHtml = '';
    if (st.finished) {
      const doneTotal = st.correct + st.incorrect;
      const doneAcc = doneTotal ? Math.round((st.correct / doneTotal) * 100) : 0;
      bodyHtml = `
        <div class="mc-study-stage" style="text-align:center;">
          <div style="font-size:44px;color:var(--sage);line-height:1;">✓</div>
          <div style="font-size:21px;font-weight:500;">本次學習完成</div>
          <div class="mc-card" style="text-align:left;margin-bottom:4px;">
            <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
              <span style="font-size:13px;color:var(--text-secondary);">正確率</span>
              <strong style="font-size:22px;color:var(--sage);">${doneAcc}%</strong>
            </div>
            <div class="mc-pbar" style="margin-bottom:12px;"><i style="width:${doneAcc}%;background:var(--sage);"></i></div>
            <div style="display:flex;justify-content:space-around;font-size:13px;">
              <span style="color:var(--sage);font-weight:600;">已掌握 ${st.correct} 張</span>
              <span style="color:var(--crimson);font-weight:600;">需再加強 ${st.incorrect} 張</span>
            </div>
          </div>
          ${st.missed.length ? `
            <button class="mc-block-btn crimson-outline" type="button" data-action="retry-missed">只重練答錯的單字 (${st.missed.length} 張)</button>
          ` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button class="mc-block-btn secondary" type="button" data-action="restart-study">再複習一次</button>
            <button class="mc-block-btn primary" type="button" data-action="close-sheet">完成學習</button>
          </div>
        </div>
      `;
    } else if (!st.cards.length) {
      bodyHtml = `
        <div class="mc-study-stage" style="text-align:center;">
          <div style="font-size:36px;">🌿</div>
          <div style="font-size:16px;font-weight:600;">此範圍目前沒有待複習單字</div>
          <div style="font-size:12.5px;color:var(--text-secondary);">太棒了！你可以切換至「全部」自由複習。</div>
          <button class="mc-block-btn primary" type="button" data-action="set-study-scope" data-scope="all">切換至「全部 (${src.length})」</button>
        </div>
      `;
    } else {
      const item = st.cards[st.index];
      const card = item.card;
      const dm = diffMeta(card.difficulty);
      const cardAccent = (THEME_MAP[item.theme] || THEME_MAP.GREEN).css;
      const hints = st.showHint ? buildSmartHint(card) : [];

      let frontMain = '';
      if (st.mode === 'standard') {
        frontMain = `
          <div style="font-size:31px;font-weight:400;letter-spacing:-0.02em;margin-bottom:10px;word-break:break-word;">${escapeHtml(card.word)}</div>
          <button class="mc-pill-btn" type="button" data-action="speak" data-text="${escapeHtml(card.word)}" data-ctx="${escapeHtml(card.example)}" style="padding:6px 14px;">
            <span class="mc-wave mc-wave-live ${speech.isSpeaking ? 'active' : ''}"><span></span><span></span><span></span></span>
            <span>發音</span>
          </button>
        `;
      } else if (st.mode === 'reverse') {
        frontMain = `
          <span class="mc-badge slate" style="margin-bottom:10px;">反向測驗 · 回想原字</span>
          <div style="font-size:18px;font-weight:500;line-height:1.45;margin-bottom:8px;">${escapeHtml(card.definition)}</div>
          <div style="font-size:11.5px;color:var(--text-muted);">輕點卡片或按「查看釋義」核對單字與發音</div>
        `;
      } else {
        frontMain = `
          <span class="mc-badge crimson" style="margin-bottom:12px;">聽力模式 · 聽音辨字</span>
          <button type="button" data-action="speak" data-text="${escapeHtml(card.word)}" data-ctx="${escapeHtml(card.example)}" style="width:76px;height:76px;border-radius:50%;border:2px solid ${cardAccent};background:var(--surface-2);color:${cardAccent};cursor:pointer;display:flex;align-items:center;justify-content:center;margin-bottom:10px;">
            <span class="mc-wave lg mc-wave-live ${speech.isSpeaking ? 'active' : ''}"><span></span><span></span><span></span><span></span><span></span></span>
          </button>
          <div style="font-size:12px;color:var(--text-secondary);">點擊重新播放${speech.isSlow ? '（慢速 0.75x）' : ''}</div>
        `;
      }

      bodyHtml = `
        <div class="mc-study-stage">
          <div class="mc-flip-wrap">
            <div class="mc-swipe-badge no" id="mcSwipeNo">✕ 還不熟</div>
            <div class="mc-swipe-badge ok" id="mcSwipeOk">已記住 ✓</div>
            <div class="mc-flip-card ${st.flipped ? 'flipped' : ''}" id="mcFlipCard">
              <!-- Front -->
              <div class="mc-face front">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                    <span class="mc-badge" style="font-size:10px;padding:2px 7px;">${posLabel(card.partOfSpeech)}</span>
                    <span class="mc-badge ${dm.cls}" style="font-size:10px;padding:2px 7px;">${dm.label}</span>
                    ${!st.deckId ? `<span class="mc-badge" style="font-size:9.5px;padding:2px 6px;">${escapeHtml(item.deckName)}</span>` : ''}
                  </div>
                  ${renderDots(card.masteryLevel, cardAccent)}
                </div>
                <div style="display:flex;flex-direction:column;align-items:center;text-align:center;padding:12px 4px;">
                  ${frontMain}
                  ${st.showHint ? `<div class="mc-hint-box">${hints.map(h => `<div>${escapeHtml(h)}</div>`).join('')}</div>` : ''}
                </div>
                <div style="text-align:center;font-size:11px;color:var(--text-muted);">輕點卡片翻轉查看答案</div>
              </div>
              <!-- Back -->
              <div class="mc-face back">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span style="font-size:18px;font-weight:600;">${escapeHtml(card.word)}</span>
                    <button class="mc-speak-btn" type="button" data-action="speak" data-text="${escapeHtml(card.word)}" data-ctx="${escapeHtml(card.example)}" style="width:26px;height:26px;font-size:12px;">🔊</button>
                  </div>
                  ${renderDots(card.masteryLevel, cardAccent)}
                </div>
                <div style="padding:10px 0;">
                  <div style="font-size:10.5px;color:var(--text-muted);margin-bottom:3px;">釋義</div>
                  <div style="font-size:17px;font-weight:500;line-height:1.4;margin-bottom:12px;">${escapeHtml(card.definition)}</div>
                  ${card.example ? `
                    <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:9px 11px;display:flex;align-items:flex-start;gap:8px;">
                      <div style="flex:1;font-size:12.5px;color:var(--text-secondary);">${escapeHtml(card.example)}</div>
                      <button class="mc-speak-btn" type="button" data-action="speak" data-text="${escapeHtml(card.example)}" data-ctx="${escapeHtml(card.example)}" style="width:24px;height:24px;font-size:11px;">🔊</button>
                    </div>
                  ` : ''}
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--text-muted);">
                  <span>← 左滑還不熟 · 右滑已記住 →</span>
                  <span>答對下次：${reviewIntervalDays(Math.min(5, card.masteryLevel + 1))} 天後</span>
                </div>
              </div>
            </div>
          </div>

          ${st.flipped ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <button class="mc-block-btn crimson-outline" type="button" data-action="study-rate" data-correct="0">✕ 還不熟</button>
              <button class="mc-block-btn sage" type="button" data-action="study-rate" data-correct="1">✓ 已記住</button>
            </div>
          ` : `
            <div style="display:flex;gap:9px;">
              <button class="mc-block-btn primary" type="button" data-action="study-flip" style="flex:1;">查看釋義</button>
              <button class="mc-pill-btn" type="button" data-action="study-hint" title="智慧挖空提示" style="padding:0 14px;border-radius:10px;font-size:16px;color:var(--ochre);background:rgba(189,138,82,0.12);border-color:rgba(189,138,82,0.35);">💡</button>
            </div>
          `}
        </div>
      `;
    }

    return `<div class="mc-sheet">${headerHtml}${bodyHtml}</div>`;
  }

  function renderDeckFormSheet() {
    const isEdit = state.sheet.type === 'editDeck';
    const f = state.form;
    const valid = f.name.trim().length > 0;
    const t = THEME_MAP[f.colorTheme] || THEME_MAP.GREEN;
    return `
      <div class="mc-sheet">
        <div class="mc-sheet-scroll">
          <div style="margin-bottom:16px;">
            <div class="mc-page-title" style="font-size:21px;">${isEdit ? '編輯單字庫' : '建立單字庫'}</div>
            <div class="mc-date">${isEdit ? '修改庫名稱或色調標籤' : '依主題或檢定分類管理你的字卡'}</div>
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label for="mcDeckName">單字庫名稱 *</label></div>
            <input class="mc-input" id="mcDeckName" type="text" placeholder="例如：TOEIC 高頻單字..." value="${escapeHtml(f.name)}">
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label for="mcDeckDesc">備註說明</label></div>
            <input class="mc-input" id="mcDeckDesc" type="text" placeholder="選填，簡要描述內容..." value="${escapeHtml(f.description)}">
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label>主題色標籤</label></div>
            <div class="mc-picker-row">
              ${Object.entries(THEME_MAP).map(([k, v]) => `
                <button class="mc-swatch-pick ${f.colorTheme === k ? 'active' : ''}" type="button" data-action="pick-theme" data-theme="${k}" title="${v.label}">
                  <span style="background:${v.css};"></span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="mc-card" style="padding:12px 13px;display:flex;align-items:center;gap:10px;margin-top:8px;">
            <span class="mc-dot" style="background:${t.css};"></span>
            <div>
              <div style="font-size:14px;font-weight:600;">${escapeHtml(f.name.trim() || '未命名單字庫')}</div>
              <div style="font-size:11px;color:var(--text-muted);">${isEdit ? findDeck(f.deckId).cards.length : 0} 張單字</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
            <button class="mc-block-btn secondary" type="button" data-action="close-sheet">取消</button>
            <button class="mc-block-btn primary" id="mcSaveDeckBtn" type="button" data-action="save-deck" ${valid ? '' : 'disabled'}>${isEdit ? '儲存變更' : '建立'}</button>
          </div>
          ${isEdit ? `
            <button class="mc-block-btn danger" type="button" data-action="ask-delete-deck" data-deck-id="${f.deckId}" style="margin-top:12px;">刪除此單字庫</button>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderCardFormSheet() {
    const isEdit = state.sheet.type === 'editCard';
    const f = state.form;
    const valid = f.word.trim().length > 0 && f.definition.trim().length > 0;
    const parsedTags = parseTags(f.tagsInput);
    return `
      <div class="mc-sheet">
        <div class="mc-sheet-scroll">
          <div style="margin-bottom:14px;">
            <div class="mc-page-title" style="font-size:21px;">${isEdit ? '編輯單字' : '新增單字'}</div>
            <div class="mc-date">必填欄位為「單字」與「釋義」，空白時將停用儲存按鈕</div>
          </div>
          ${state.banner ? `<div class="wt-banner-ok">✓ ${escapeHtml(state.banner)}</div>` : ''}
          <div class="mc-field">
            <div class="mc-field-head">
              <label for="mcCardWord">單字 *</label>
              <button class="mc-pill-btn" type="button" data-action="preview-speak" data-field="word" style="padding:2px 8px;font-size:10.5px;">🔊 試聽發音</button>
            </div>
            <input class="mc-input" id="mcCardWord" type="text" placeholder="例如：resilient 或 経験" value="${escapeHtml(f.word)}">
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label for="mcCardDef">釋義 *</label></div>
            <textarea class="mc-textarea" id="mcCardDef" rows="2" placeholder="輸入中文或英文釋義...">${escapeHtml(f.definition)}</textarea>
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label>詞性</label></div>
            <div class="mc-picker-row">
              ${POS_LIST.map(p => `
                <button class="mc-tag-chip ${f.partOfSpeech === p.raw ? 'active' : ''}" type="button" data-action="pick-pos" data-pos="${p.raw}">${p.raw}</button>
              `).join('')}
            </div>
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label>難易度</label></div>
            <div class="mc-picker-row">
              ${DIFF_LIST.map(d => `
                <button class="mc-tag-chip ${f.difficulty === d.raw ? 'active' : ''}" type="button" data-action="pick-diff" data-diff="${d.raw}">${d.label}</button>
              `).join('')}
            </div>
          </div>
          <div class="mc-field">
            <div class="mc-field-head">
              <label for="mcCardEx">例句</label>
              <button class="mc-pill-btn" type="button" data-action="preview-speak" data-field="example" style="padding:2px 8px;font-size:10.5px;">🔊 試聽例句</button>
            </div>
            <textarea class="mc-textarea" id="mcCardEx" rows="2" placeholder="輸入例句（搭配挖空提示更有效）...">${escapeHtml(f.example)}</textarea>
          </div>
          <div class="mc-field">
            <div class="mc-field-head"><label for="mcCardTags">標籤（支援 , / ， / 、 分隔）</label></div>
            <input class="mc-input" id="mcCardTags" type="text" placeholder="例如：ielts、speaking" value="${escapeHtml(f.tagsInput)}">
            <div id="mcTagPreview" style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;">
              ${parsedTags.map(tg => `<span class="mc-badge">#${escapeHtml(tg)}</span>`).join('')}
            </div>
          </div>
          ${!isEdit ? `
            <button class="mc-block-btn secondary" id="mcSaveContinueBtn" type="button" data-action="save-card-continue" style="margin-bottom:9px;" ${valid ? '' : 'disabled'}>＋ 儲存並繼續新增下一張</button>
          ` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button class="mc-block-btn secondary" type="button" data-action="close-sheet">取消</button>
            <button class="mc-block-btn primary" id="mcSaveCardBtn" type="button" data-action="save-card-done" ${valid ? '' : 'disabled'}>${isEdit ? '儲存變更' : '新增完成'}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderAlert() {
    if (!state.alert) return '';
    return `
      <div class="mc-alert-backdrop">
        <div class="mc-alert-box" role="alertdialog" aria-modal="true">
          <div class="mc-alert-body">
            <div class="mc-alert-title">${escapeHtml(state.alert.title)}</div>
            <div class="mc-alert-msg">${escapeHtml(state.alert.msg)}</div>
          </div>
          <div class="mc-alert-actions">
            <button class="mc-alert-btn" type="button" data-action="cancel-alert">取消</button>
            <button class="mc-alert-btn destructive" type="button" data-action="confirm-alert">${escapeHtml(state.alert.confirmLabel || '刪除')}</button>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- Main Render ---------- */
  function render() {
    const root = document.getElementById(MOUNT_ID);
    if (!root) return;

    let tabBody = '';
    if (state.tab === 'home') tabBody = renderHomeView();
    else if (state.tab === 'decks') {
      const activeDeck = state.activeDeckId ? findDeck(state.activeDeckId) : null;
      tabBody = activeDeck ? renderDeckDetailView(activeDeck) : renderDeckListView();
    } else tabBody = renderStatsView();

    let sheetHtml = '';
    if (state.sheet) {
      if (state.sheet.type === 'study') sheetHtml = renderStudySheet();
      else if (state.sheet.type === 'addDeck' || state.sheet.type === 'editDeck') sheetHtml = renderDeckFormSheet();
      else if (state.sheet.type === 'addCard' || state.sheet.type === 'editCard') sheetHtml = renderCardFormSheet();
    }

    root.innerHTML = `
      <div class="mc-app-scroll" id="mcMainScroll">${tabBody}</div>
      <div class="mc-tabbar" role="tablist">
        <button class="mc-tab-btn ${state.tab === 'home' ? 'active' : ''}" type="button" data-action="go-tab" data-tab="home">
          <span class="ico">⌂</span><span>首頁</span>
        </button>
        <button class="mc-tab-btn ${state.tab === 'decks' ? 'active' : ''}" type="button" data-action="go-tab" data-tab="decks">
          <span class="ico">▤</span><span>單字庫</span>
        </button>
        <button class="mc-tab-btn ${state.tab === 'stats' ? 'active' : ''}" type="button" data-action="go-tab" data-tab="stats">
          <span class="ico">▥</span><span>學習統計</span>
        </button>
      </div>
      ${sheetHtml}
      ${renderAlert()}
      ${state.toast ? `<div class="mc-app-toast">${escapeHtml(state.toast)}</div>` : ''}
    `;

    bindInputListeners();
    bindSwipeListeners();
  }

  function renderChecklist() {
    const mount = document.getElementById(SIDEBAR_ID);
    if (!mount) return;
    const done = state.completedTasks.size;
    const pct = Math.round((done / TASKS.length) * 100);
    mount.innerHTML = `
      <h3><span>快速體驗任務清單</span><span class="sandbox-progress-txt">${done} / ${TASKS.length}</span></h3>
      <p class="sandbox-note">點選任一任務可直接跳轉至對應畫面，完成操作後會自動打勾。</p>
      <div class="sandbox-progress-row">
        <div class="mc-pbar"><i style="width:${pct}%;background:var(--sage);"></i></div>
      </div>
      <div class="checklist">
        ${TASKS.map(t => {
          const isDone = state.completedTasks.has(t.id);
          return `
            <button class="chk-item ${isDone ? 'done' : ''}" type="button" data-jump-scenario="${t.jump}">
              <span class="chk-box">${isDone ? '✓' : ''}</span>
              <span class="chk-label">${escapeHtml(t.label)}</span>
              <span class="chk-go">前往 →</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
    mount.querySelectorAll('[data-jump-scenario]').forEach(btn => {
      btn.addEventListener('click', () => openScenario(btn.getAttribute('data-jump-scenario'), false));
    });
  }

  /* ---------- Input & Form Listeners (preserve focus while typing) ---------- */
  function syncCardSaveButtons() {
    const valid = state.form.word.trim().length > 0 && state.form.definition.trim().length > 0;
    const b1 = document.getElementById('mcSaveContinueBtn');
    const b2 = document.getElementById('mcSaveCardBtn');
    if (b1) b1.disabled = !valid;
    if (b2) b2.disabled = !valid;
  }

  function bindInputListeners() {
    const ds = document.getElementById('mcDeckSearchInput');
    if (ds) {
      ds.addEventListener('input', e => {
        state.deckSearch = e.target.value;
        if (state.deckSearch.trim()) markTask('search');
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('mcDeckSearchInput');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    const cs = document.getElementById('mcCardSearchInput');
    if (cs) {
      cs.addEventListener('input', e => {
        state.cardSearch = e.target.value;
        if (state.cardSearch.trim()) markTask('search');
        const pos = e.target.selectionStart;
        render();
        const next = document.getElementById('mcCardSearchInput');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }

    const sortSel = document.getElementById('mcSortSelect');
    if (sortSel) {
      sortSel.addEventListener('change', e => {
        state.sortOption = e.target.value;
        markTask('search');
        render();
      });
    }

    const dn = document.getElementById('mcDeckName');
    if (dn) {
      dn.addEventListener('input', e => {
        state.form.name = e.target.value;
        const btn = document.getElementById('mcSaveDeckBtn');
        if (btn) btn.disabled = !state.form.name.trim();
      });
    }
    const dd = document.getElementById('mcDeckDesc');
    if (dd) dd.addEventListener('input', e => { state.form.description = e.target.value; });

    const cw = document.getElementById('mcCardWord');
    if (cw) cw.addEventListener('input', e => { state.form.word = e.target.value; syncCardSaveButtons(); });
    const cd = document.getElementById('mcCardDef');
    if (cd) cd.addEventListener('input', e => { state.form.definition = e.target.value; syncCardSaveButtons(); });
    const ce = document.getElementById('mcCardEx');
    if (ce) ce.addEventListener('input', e => { state.form.example = e.target.value; });
    const ct = document.getElementById('mcCardTags');
    if (ct) {
      ct.addEventListener('input', e => {
        state.form.tagsInput = e.target.value;
        const pv = document.getElementById('mcTagPreview');
        if (pv) pv.innerHTML = parseTags(state.form.tagsInput).map(tg => `<span class="mc-badge">#${escapeHtml(tg)}</span>`).join('');
      });
    }
  }

  /* ---------- 3D Card Tap & Swipe Gesture ---------- */
  function bindSwipeListeners() {
    const cardEl = document.getElementById('mcFlipCard');
    if (!cardEl || !state.study || state.study.finished) return;

    let startX = 0;
    let dx = 0;
    let moved = false;
    let active = false;
    const badgeOk = document.getElementById('mcSwipeOk');
    const badgeNo = document.getElementById('mcSwipeNo');

    cardEl.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      active = true;
      moved = false;
      startX = e.clientX;
      dx = 0;
      if (state.study.flipped) cardEl.classList.add('dragging');
      try { cardEl.setPointerCapture(e.pointerId); } catch (_) {}
    });

    cardEl.addEventListener('pointermove', e => {
      if (!active) return;
      dx = e.clientX - startX;
      if (Math.abs(dx) > 8) moved = true;
      if (state.study.flipped) {
        const rot = dx / 18;
        cardEl.style.transform = `translateX(${dx}px) rotate(${rot}deg) rotateY(180deg)`;
        if (badgeOk) badgeOk.style.opacity = dx > 35 ? Math.min(1, (dx - 35) / 60) : 0;
        if (badgeNo) badgeNo.style.opacity = dx < -35 ? Math.min(1, (-dx - 35) / 60) : 0;
      }
    });

    function finishPointer() {
      if (!active) return;
      active = false;
      cardEl.classList.remove('dragging');
      if (!moved) {
        state.study.flipped = !state.study.flipped;
        if (state.study.flipped) markTask('hint');
        render();
        return;
      }
      if (state.study.flipped && Math.abs(dx) > 95) {
        const isCorrect = dx > 0;
        cardEl.style.transition = 'transform 0.22s ease, opacity 0.22s ease';
        cardEl.style.transform = `translateX(${isCorrect ? 360 : -360}px) rotate(${isCorrect ? 16 : -16}deg) rotateY(180deg)`;
        cardEl.style.opacity = '0';
        setTimeout(() => markStudyCard(isCorrect), 170);
      } else {
        cardEl.style.transform = '';
        if (badgeOk) badgeOk.style.opacity = 0;
        if (badgeNo) badgeNo.style.opacity = 0;
      }
    }

    cardEl.addEventListener('pointerup', finishPointer);
    cardEl.addEventListener('pointercancel', finishPointer);
  }

  /* ---------- Delegated Click Handler ---------- */
  function handleClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (state.study && state.study.menuOpen && !e.target.closest('.mc-study-popover')) {
        state.study.menuOpen = false;
        render();
      }
      return;
    }

    const action = el.getAttribute('data-action');
    if (action === 'speak') {
      e.stopPropagation();
      speech.speak(el.getAttribute('data-text'), el.getAttribute('data-ctx') || '');
      return;
    }
    if (action === 'go-tab') {
      state.tab = el.getAttribute('data-tab');
      if (state.tab !== 'decks') state.activeDeckId = null;
      state.sheet = null;
      render();
      return;
    }
    if (action === 'open-deck') {
      state.tab = 'decks';
      state.activeDeckId = el.getAttribute('data-deck-id');
      state.cardSearch = '';
      state.selectedTag = null;
      state.highlightedCardId = null;
      state.expandedCardId = null;
      render();
      return;
    }
    if (action === 'back-decks') {
      state.activeDeckId = null;
      state.highlightedCardId = null;
      state.expandedCardId = null;
      render();
      return;
    }
    if (action === 'clear-deck-search') { state.deckSearch = ''; render(); return; }
    if (action === 'clear-card-search') { state.cardSearch = ''; render(); return; }
    if (action === 'jump-card') {
      state.activeDeckId = el.getAttribute('data-deck-id');
      const cid = el.getAttribute('data-card-id');
      state.highlightedCardId = cid;
      state.expandedCardId = cid;
      state.selectedTag = null;
      state.cardSearch = '';
      markTask('search');
      render();
      return;
    }
    if (action === 'toggle-card') {
      const cid = el.getAttribute('data-card-id');
      state.expandedCardId = state.expandedCardId === cid ? null : cid;
      render();
      return;
    }
    if (action === 'filter-tag') {
      const tg = el.getAttribute('data-tag');
      state.selectedTag = tg || null;
      if (state.selectedTag) markTask('search');
      render();
      return;
    }
    if (action === 'start-due') {
      const did = el.getAttribute('data-deck-id') || null;
      startStudy(did, 'due');
      return;
    }
    if (action === 'start-deck-study') {
      startStudy(el.getAttribute('data-deck-id'), 'all');
      return;
    }
    if (action === 'close-sheet') {
      speech.stop();
      state.sheet = null;
      state.banner = null;
      render();
      return;
    }
    if (action === 'study-flip') {
      state.study.flipped = !state.study.flipped;
      if (state.study.flipped) markTask('hint');
      render();
      return;
    }
    if (action === 'study-hint') {
      state.study.showHint = !state.study.showHint;
      if (state.study.showHint) markTask('hint');
      render();
      return;
    }
    if (action === 'study-rate') {
      markStudyCard(el.getAttribute('data-correct') === '1');
      return;
    }
    if (action === 'study-undo') { undoStudyStep(); return; }
    if (action === 'toggle-study-menu') { state.study.menuOpen = !state.study.menuOpen; render(); return; }
    if (action === 'set-study-mode') {
      state.study.mode = el.getAttribute('data-mode');
      state.study.menuOpen = false;
      state.study.flipped = false;
      state.study.showHint = false;
      markTask('modes');
      render();
      const cur = state.study.cards[state.study.index];
      if (state.study.mode === 'listening' && cur) speech.speak(cur.card.word, cur.card.example);
      return;
    }
    if (action === 'toggle-slow-speech') {
      speech.isSlow = !speech.isSlow;
      state.study.menuOpen = false;
      markTask('modes');
      showAppToast(speech.isSlow ? '已開啟慢速發音 (0.75x)' : '已切換為標準語速');
      const cur = state.study.cards[state.study.index];
      if (cur) speech.speak(cur.card.word, cur.card.example);
      render();
      return;
    }
    if (action === 'toggle-autoplay') {
      speech.autoPlay = !speech.autoPlay;
      showAppToast(speech.autoPlay ? '自動發音：開啟' : '自動發音：關閉');
      const cur = state.study && state.study.cards[state.study.index];
      if (speech.autoPlay && cur) speech.speak(cur.card.word, cur.card.example);
      render();
      return;
    }
    if (action === 'set-study-scope') {
      state.study.scope = el.getAttribute('data-scope');
      rebuildStudyQueue();
      render();
      return;
    }
    if (action === 'retry-missed') {
      const missed = state.study.missed.slice();
      state.study.cards = missed;
      state.study.index = 0;
      state.study.correct = 0;
      state.study.incorrect = 0;
      state.study.missed = [];
      state.study.history = [];
      state.study.flipped = false;
      state.study.showHint = false;
      state.study.finished = false;
      state.study.isRetryMissed = true;
      render();
      return;
    }
    if (action === 'restart-study') { rebuildStudyQueue(); render(); return; }
    if (action === 'select-level') {
      const lv = Number(el.getAttribute('data-level'));
      state.selectedLevel = state.selectedLevel === lv ? null : lv;
      markTask('stats');
      render();
      return;
    }
    if (action === 'restore-samples') {
      state.decks = createSampleDecks();
      showAppToast('已載入範例字卡庫 ✓');
      render();
      return;
    }
    if (action === 'open-add-deck') {
      state.sheet = { type: 'addDeck' };
      state.form = { name: '', description: '', colorTheme: 'GREEN' };
      render();
      return;
    }
    if (action === 'open-edit-deck') {
      const d = findDeck(el.getAttribute('data-deck-id'));
      if (!d) return;
      state.sheet = { type: 'editDeck' };
      state.form = { deckId: d.id, name: d.name, description: d.description, colorTheme: d.colorTheme };
      render();
      return;
    }
    if (action === 'pick-theme') {
      state.form.colorTheme = el.getAttribute('data-theme');
      render();
      return;
    }
    if (action === 'save-deck') {
      const name = state.form.name.trim();
      if (!name) return;
      if (state.sheet.type === 'editDeck') {
        const d = findDeck(state.form.deckId);
        if (d) { d.name = name; d.description = state.form.description.trim(); d.colorTheme = state.form.colorTheme; }
        showAppToast('已更新單字庫 ✓');
      } else {
        state.decks.push({
          id: nextId('deck'),
          name,
          description: state.form.description.trim(),
          colorTheme: state.form.colorTheme,
          createdAt: Date.now(),
          cards: []
        });
        showAppToast(`已建立「${name}」`);
      }
      state.sheet = null;
      render();
      return;
    }
    if (action === 'ask-delete-deck') {
      const did = el.getAttribute('data-deck-id');
      const d = findDeck(did);
      if (!d) return;
      state.alert = {
        title: '確認刪除單字庫',
        msg: `確定要刪除「${d.name}」與其中的 ${d.cards.length} 張單字嗎？此操作無法還原。`,
        confirmLabel: '刪除',
        onConfirm: () => {
          state.decks = state.decks.filter(x => x.id !== did);
          if (state.activeDeckId === did) state.activeDeckId = null;
          state.sheet = null;
          showAppToast('已刪除單字庫');
        }
      };
      render();
      return;
    }
    if (action === 'open-add-card') {
      state.sheet = { type: 'addCard' };
      state.banner = null;
      state.form = {
        deckId: el.getAttribute('data-deck-id'),
        word: '', definition: '', example: '',
        partOfSpeech: 'n.', difficulty: 'MEDIUM', tagsInput: ''
      };
      render();
      return;
    }
    if (action === 'open-edit-card') {
      const did = el.getAttribute('data-deck-id');
      const c = findCardInDeck(did, el.getAttribute('data-card-id'));
      if (!c) return;
      state.sheet = { type: 'editCard' };
      state.banner = null;
      state.form = {
        deckId: did, cardId: c.id,
        word: c.word, definition: c.definition, example: c.example,
        partOfSpeech: c.partOfSpeech, difficulty: c.difficulty, tagsInput: c.tags.join(', ')
      };
      render();
      return;
    }
    if (action === 'pick-pos') { state.form.partOfSpeech = el.getAttribute('data-pos'); render(); return; }
    if (action === 'pick-diff') { state.form.difficulty = el.getAttribute('data-diff'); render(); return; }
    if (action === 'preview-speak') {
      const field = el.getAttribute('data-field');
      const text = field === 'example' ? state.form.example : state.form.word;
      if (!text.trim()) { showAppToast('請先輸入文字再試聽'); return; }
      speech.speak(text, state.form.example);
      return;
    }
    if (action === 'save-card-continue' || action === 'save-card-done') {
      const w = state.form.word.trim();
      const def = state.form.definition.trim();
      if (!w || !def) return;
      const d = findDeck(state.form.deckId);
      if (!d) return;
      const tags = parseTags(state.form.tagsInput);
      if (state.sheet.type === 'editCard') {
        const c = findCardInDeck(d.id, state.form.cardId);
        if (c) {
          c.word = w; c.definition = def; c.example = state.form.example.trim();
          c.partOfSpeech = state.form.partOfSpeech; c.difficulty = state.form.difficulty; c.tags = tags;
        }
        state.sheet = null;
        showAppToast('已儲存單字變更 ✓');
      } else {
        d.cards.push({
          id: nextId('card'),
          word: w, definition: def, example: state.form.example.trim(),
          partOfSpeech: state.form.partOfSpeech, difficulty: state.form.difficulty,
          tags, masteryLevel: 0, reviewCount: 0, lastReviewed: null, nextReviewDate: null,
          createdAt: Date.now()
        });
        markTask('add');
        if (action === 'save-card-continue') {
          state.banner = `已儲存「${w}」，保留詞性與難度，可繼續新增下一張`;
          state.form.word = '';
          state.form.definition = '';
          state.form.example = '';
          state.form.tagsInput = '';
          render();
          const inp = document.getElementById('mcCardWord');
          if (inp) inp.focus();
          return;
        }
        state.sheet = null;
        state.banner = null;
        showAppToast(`已新增「${w}」`);
      }
      render();
      return;
    }
    if (action === 'ask-delete-card') {
      const did = el.getAttribute('data-deck-id');
      const cid = el.getAttribute('data-card-id');
      const c = findCardInDeck(did, cid);
      if (!c) return;
      state.alert = {
        title: '確認刪除單字',
        msg: `確定要刪除「${c.word}」嗎？此操作無法還原。`,
        confirmLabel: '刪除',
        onConfirm: () => {
          const d = findDeck(did);
          if (d) d.cards = d.cards.filter(x => x.id !== cid);
          if (state.expandedCardId === cid) state.expandedCardId = null;
          showAppToast('已刪除單字');
        }
      };
      render();
      return;
    }
    if (action === 'cancel-alert') { state.alert = null; render(); return; }
    if (action === 'confirm-alert') {
      const fn = state.alert && state.alert.onConfirm;
      state.alert = null;
      if (fn) fn();
      render();
      return;
    }
  }

  /* ---------- Keyboard Shortcuts for Study Mode ---------- */
  function handleKeydown(e) {
    if (!state.sheet || state.sheet.type !== 'study' || !state.study) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state.study.finished) return;

    if (e.code === 'Space') {
      e.preventDefault();
      state.study.flipped = !state.study.flipped;
      if (state.study.flipped) markTask('hint');
      render();
    } else if (e.key === 'ArrowRight' && state.study.flipped) {
      e.preventDefault();
      markStudyCard(true);
    } else if (e.key === 'ArrowLeft' && state.study.flipped) {
      e.preventDefault();
      markStudyCard(false);
    } else if (e.key.toLowerCase() === 'h' && !state.study.flipped) {
      state.study.showHint = !state.study.showHint;
      markTask('hint');
      render();
    } else if (e.key.toLowerCase() === 's') {
      const cur = state.study.cards[state.study.index];
      if (cur) speech.speak(cur.card.word, cur.card.example);
    } else if (e.key.toLowerCase() === 'z') {
      undoStudyStep();
    }
  }

  /* ---------- Public API (for Walkthrough deep-linking & toolbar) ---------- */
  function resetAll() {
    speech.stop();
    speech.autoPlay = false;
    speech.isSlow = false;
    state = createInitialState();
    render();
    renderChecklist();
    showAppToast('已重設為預設範例資料');
  }

  function toggleExpand() {
    const shell = document.getElementById('mcDeviceShell');
    const layout = document.getElementById('mcSandboxLayout');
    const btn = document.getElementById('mcExpandBtn');
    state.expandedFrame = !state.expandedFrame;
    if (shell) shell.classList.toggle('expanded', state.expandedFrame);
    if (layout) layout.classList.toggle('expanded', state.expandedFrame);
    if (btn) btn.textContent = state.expandedFrame ? '縮小回手機寬度' : '放大寬螢幕檢視';
  }

  function openScenario(id, shouldScroll = true) {
    if (shouldScroll) {
      const sec = document.getElementById('interactive-demo');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    speech.stop();
    state.alert = null;
    state.banner = null;

    if (!state.decks.length) state.decks = createSampleDecks();
    const enDeck = state.decks[0];
    const jpDeck = state.decks[1] || enDeck;

    if (id === 'srs') {
      state.tab = 'home';
      state.sheet = null;
      render();
      showAppToast('試著點選「今日到期複習」開始！');
    } else if (id === 'flip-undo') {
      state.tab = 'home';
      startStudy(enDeck.id, 'all', { mode: 'standard', preserveOrder: true });
      showAppToast('點擊 💡 看提示，或點擊卡片 3D 翻轉');
    } else if (id === 'modes-tts') {
      state.tab = 'home';
      startStudy(jpDeck.id, 'all', { mode: 'listening', preserveOrder: true });
      showAppToast('已開啟日文聽力模式，可切換反向或慢速');
    } else if (id === 'add-card') {
      state.tab = 'decks';
      state.activeDeckId = enDeck.id;
      state.sheet = { type: 'addCard' };
      state.form = {
        deckId: enDeck.id, word: '', definition: '', example: '',
        partOfSpeech: 'adj.', difficulty: 'MEDIUM', tagsInput: ''
      };
      render();
      showAppToast('欄位空白時儲存鈕已停用（防呆）');
    } else if (id === 'search-filter') {
      state.tab = 'decks';
      state.activeDeckId = null;
      state.sheet = null;
      state.deckSearch = 'jlpt';
      markTask('search');
      render();
      showAppToast('已示範跨庫搜尋「jlpt」');
    } else if (id === 'stats-theme') {
      state.tab = 'stats';
      state.sheet = null;
      state.selectedLevel = 3;
      markTask('stats');
      render();
      showAppToast('點擊各 Lv. 長條圖可檢視佔比');
    }
  }

  function init() {
    const mount = document.getElementById(MOUNT_ID);
    if (!mount) return;
    state = createInitialState();
    mount.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeydown);

    const resetBtn = document.getElementById('mcResetBtn');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);
    const expBtn = document.getElementById('mcExpandBtn');
    if (expBtn) expBtn.addEventListener('click', toggleExpand);

    render();
    renderChecklist();
  }

  window.MyCardDemo = {
    openScenario,
    resetAll,
    toggleExpand
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
