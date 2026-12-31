<script>
  import { labelHints } from './lib/labels.js';
  import Icon from './components/Icon.svelte';
  import { onMount } from 'svelte';
  import {
    bookmarks,
    byCategory,
    byYear,
    byMonth,
    recentlyOpened,
    newlyAdded,
    loading,
    error,
    loadBookmarks
  } from './stores/bookmarks.js';
  import { viewMode, sortMode, searchQuery } from './stores/settings.js';
  import Toolbar from './components/Toolbar.svelte';
  import BookmarkGrid from './components/BookmarkGrid.svelte';
  import BookmarkList from './components/BookmarkList.svelte';
  import BookmarkGraph from './components/BookmarkGraph.svelte';
  import FolderPicker from './components/FolderPicker.svelte';
  import Toast from './components/Toast.svelte';

  let toolbar;

  onMount(() => {
    loadBookmarks();
  });

  // Format month key "YYYY-MM" to display string
  function formatMonth(key) {
    if (key === 'Unknown') return key;
    const [y, m] = key.split('-');
    return `${y}年${parseInt(m)}月`;
  }

  // Filter bookmarks by search query
  function filterBookmarks(list, query) {
    if (!query) return list;
    const q = query.toLowerCase();
    return list.filter(bm =>
      bm.title.toLowerCase().includes(q) ||
      bm.url.toLowerCase().includes(q)
    );
  }

  // Reactive: compute the current view data
  $: filteredBookmarks = filterBookmarks($bookmarks, $searchQuery);

  $: currentGroups = (() => {
    const q = $searchQuery;
    switch ($sortMode) {
      case 'category': {
        const groups = {};
        for (const [key, items] of Object.entries($byCategory)) {
          const filtered = filterBookmarks(items, q);
          if (filtered.length > 0) groups[key] = filtered;
        }
        return groups;
      }
      case 'year': {
        const groups = {};
        for (const [key, items] of Object.entries($byYear)) {
          const filtered = filterBookmarks(items, q);
          if (filtered.length > 0) groups[key] = filtered;
        }
        return groups;
      }
      case 'month': {
        const groups = {};
        const labels = {};
        for (const [key, items] of Object.entries($byMonth)) {
          const filtered = filterBookmarks(items, q);
          if (filtered.length > 0) {
            groups[key] = filtered;
            labels[key] = formatMonth(key);
          }
        }
        return { groups, labels };
      }
      case 'recent':
        return { list: filterBookmarks($recentlyOpened, q) };
      case 'new':
        return { list: filterBookmarks($newlyAdded, q) };
      default:
        return { list: filteredBookmarks };
    }
  })();

  $: isGrouped = $sortMode === 'category' || $sortMode === 'year' || $sortMode === 'month';
  $: displayGroups = isGrouped ? ($sortMode === 'month' ? currentGroups.groups : currentGroups) : null;
  $: displayLabels = $sortMode === 'month' ? currentGroups.labels : null;
  $: displayList = !isGrouped ? currentGroups.list : null;
  $: empty = filteredBookmarks.length === 0 || ($viewMode !== 'graph' && displayList?.length === 0);
</script>

<main use:labelHints>
  <Toolbar bind:this={toolbar} />
  <div class="content" aria-busy={$loading}>
    {#if $loading && !$bookmarks.length}
      <div class="status" role="status">
        <div class="spinner"></div>
        <p>加载书签中...</p>
      </div>
    {:else if $error}
      <div class="status error" role="alert">
        <Icon name="alert" />
        <p>{$error}</p>
        <button class="primary" on:click={loadBookmarks}>重试</button>
      </div>
    {:else if empty}
      <div class="status" role="status">
        <Icon name={$searchQuery ? 'search' : 'bookmark'} />
        {#if $searchQuery}
          <h2>没有匹配的书签。</h2>
          <button on:click={() => toolbar.clearSearch()}>清除搜索</button>
        {:else}
          <h2>未找到书签。</h2>
          <p>{$bookmarks.length ? '切换到“分类”查看其他书签。' : '在浏览器中添加书签后，重新打开此页。'}</p>
        {/if}
      </div>
    {:else if $viewMode === 'graph'}
      <BookmarkGraph bookmarks={filteredBookmarks} />
    {:else}
      <svelte:component this={$viewMode === 'grid' ? BookmarkGrid : BookmarkList}
        groups={displayGroups} groupLabels={displayLabels} bookmarks={displayList} />
    {/if}
  </div>
  <FolderPicker />
  <Toast />
</main>

<style>
  main {
    height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  .content {
    flex: 1;
    min-height: 0;
    overflow: auto;
    scroll-padding: 8px;
    padding: 16px var(--pad) var(--pad);
  }

  @container page (width >= 560px) {
    .content { scrollbar-gutter: stable; }
  }

  .status {
    max-width: 960px;
    margin: auto;
    min-height: calc(6 * var(--row-h) + 16px);
    padding: var(--pad);
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: var(--surface);
    text-align: center;
    overflow-wrap: anywhere;
  }

  .status:not(.error) { color: var(--muted); }
  h2 { color: var(--text); }
  .status button:not(.primary) { color: var(--primary); }
  .spinner {
    width: 18px;
    height: 18px;
    border: 2px solid var(--divider);
    border-top-color: var(--muted);
    border-radius: 50%;
    animation: spin .8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
