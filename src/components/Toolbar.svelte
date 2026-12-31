<script>
  import { onDestroy } from 'svelte';
  import { viewMode, sortMode, searchQuery, showToast } from '../stores/settings.js';
  import { bookmarks } from '../stores/bookmarks.js';
  import Icon from './Icon.svelte';

  const sortOptions = [
    ['category', '分类'], ['year', '年份'], ['month', '月份'], ['recent', '最近常看'], ['new', '新增']
  ];
  const views = [['grid', '卡片视图'], ['list', '列表视图'], ['graph', 'Graph view']];

  let input;
  let query = $searchQuery;
  let debounceTimer;
  let composing = false;

  function onSearchInput(event) {
    query = event.currentTarget.value;
    clearTimeout(debounceTimer);
    if (!composing && !event.isComposing) {
      debounceTimer = setTimeout(() => searchQuery.set(query), 200);
    }
  }

  export function clearSearch() {
    clearTimeout(debounceTimer);
    searchQuery.set('');
    query = '';
    input.focus();
  }

  onDestroy(() => clearTimeout(debounceTimer));

  async function pickRandom() {
    const pick = $bookmarks[Math.floor(Math.random() * $bookmarks.length)];
    if (!pick) return;
    try {
      await chrome.tabs.create({ url: pick.url });
      showToast(`已打开「${pick.title || pick.url}」`);
    } catch (e) {
      showToast(`错误：${e.message}`);
    }
  }
</script>

<header>
  <div class="toolbar">
    <div class="name">
      <h1><img src="/icons/icon.svg" width="24" height="24" alt="" />书签整理器</h1>
      <span>{$bookmarks.length} 个书签</span>
    </div>
    <div class="field">
      <Icon name="search" />
      <input
        bind:this={input} type="text" role="searchbox" aria-label="搜索书签"
        placeholder="搜索书签..." autocomplete="off" spellcheck="false" value={query}
        on:compositionstart={() => { composing = true; clearTimeout(debounceTimer); }}
        on:compositionend={event => { composing = false; onSearchInput(event); }}
        on:input={onSearchInput}
        on:keydown={event => {
          if (event.key === 'Escape' && !composing && !event.isComposing) clearSearch();
        }}
      />
      {#if query}
        <button class="icon" title="清除搜索" aria-label="清除搜索" on:click={clearSearch}>
          <Icon name="clear" />
        </button>
      {/if}
    </div>
    <button class="primary" disabled={!$bookmarks.length} on:click={pickRandom} title="随机打开一个书签">
      <Icon name="shuffle" />随机
    </button>
    <div class="switches">
      <div class="sort" role="group" aria-label="排序和分组">
        {#each sortOptions as [value, label]}
          <button aria-pressed={$sortMode === value} on:click={() => sortMode.set(value)}>{label}</button>
        {/each}
      </div>
      <div class="views" role="group" aria-label="视图">
        {#each views as [value, label]}
          <button class="icon" aria-pressed={$viewMode === value} title={label} aria-label={label}
            on:click={() => viewMode.set(value)}>
            <Icon name={value} />
          </button>
        {/each}
      </div>
    </div>
  </div>
</header>

<style>
  header {
    background: var(--surface);
    border-bottom: 1px solid var(--divider);
    padding: var(--pad) var(--pad) 12px;
    max-height: 65dvh;
    overflow: auto;
  }
  .toolbar {
    display: grid;
    grid-template-columns: 1fr clamp(160px, 32%, 360px) max-content;
    grid-template-areas: 'name search random' 'switches switches switches';
    margin: auto;
    gap: 16px 8px;
    align-items: center;
  }
  @container page (width >= 560px) {
    header { scrollbar-gutter: stable; }
    .switches {
      grid-area: switches;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
  }
  .name, .field, .sort, .views {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
  }
  .name { grid-area: name; flex-wrap: wrap; }
  h1 { display: flex; align-items: center; gap: 8px; color: var(--text); }
  .field {
    grid-area: search;
    padding-left: 12px;
    background: var(--field);
    border-radius: 10px;
    min-height: var(--control-h);
  }
  .field:has(input:focus) { outline: 2px solid var(--primary); outline-offset: 2px; }
  .field input {
    flex: 1;
    color: var(--text);
    outline: none;
    min-height: var(--control-h);
    padding-right: 8px;
  }
  .primary { grid-area: random; justify-self: end; }
  .sort { grid-area: sort; flex-wrap: wrap; }
  .views { grid-area: views; justify-self: end; }
  .sort button, .views button { position: relative; }
  button[aria-pressed=true]::after {
    content: '';
    position: absolute;
    bottom: 3px;
    width: 12px;
    height: 2px;
    background: currentColor;
    border-radius: 2px;
  }
  @container page (width < 700px) {
    .sort button { padding-inline: 8px; }
  }
  @container page (width < 560px) {
    .toolbar {
      grid-template-columns: 1fr auto auto;
      grid-template-areas: 'name views random' 'search search search' 'sort sort sort';
      row-gap: 12px;
    }
    .switches { display: contents; }
    .name { row-gap: 0; }
    .name span { font: var(--caption); }
    .sort button { flex: auto; padding-inline: 4px; }
    .primary { padding-inline: 8px; }
  }
  @container page (width < 360px) {
    h1 img { width: 16px; height: 16px; }
    .primary :global(svg) { display: none; }
  }
</style>
