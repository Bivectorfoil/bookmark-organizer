<script>
  import { tick } from 'svelte';
  import { getFaviconUrl, getInitial } from '../lib/favicon.js';
  import { showToast, folderPickerOpen, folderPickerBookmarkId } from '../stores/settings.js';
  import { loadBookmarks } from '../stores/bookmarks.js';
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';

  export let bookmark;
  export let card = false;

  let faviconFailed = false;
  let editing = false;
  let deleting = false;
  let busy = false;
  let error = '';
  let editTitle;
  let input;
  let renameButton;
  let item;
  $: faviconUrl = getFaviconUrl(bookmark.url);
  $: date = bookmark.dateAdded ? new Date(bookmark.dateAdded).toLocaleDateString() : '';
  $: title = bookmark.title || '（无标题）';

  async function open() {
    try {
      await chrome.tabs.create({ url: bookmark.url });
    } catch (e) {
      showToast(`错误：${e.message}`);
    }
  }

  async function deleteBookmark() {
    if (!deleting || busy) return;
    busy = true;
    const neighbor = item.nextElementSibling || item.previousElementSibling;
    try {
      await chrome.bookmarks.remove(bookmark.id);
      showToast(`已删除「${bookmark.title || bookmark.url}」`);
      deleting = false;
      await loadBookmarks();
      await tick();
      const next = neighbor?.isConnected && neighbor.querySelector('.open');
      (next || document.querySelector('[role=searchbox]'))?.focus();
    } catch (e) {
      error = `错误：${e.message}。请重试。`;
    } finally {
      busy = false;
    }
  }

  async function startRename() {
    editTitle = bookmark.title;
    error = '';
    editing = true;
    await tick();
    input?.select();
  }

  function cancelRename() {
    editing = false;
    error = '';
    renameButton.focus();
  }

  async function confirmRename(restoreFocus) {
    if (!editing || busy) return;
    if (editTitle !== bookmark.title) {
      busy = true;
      try {
        await chrome.bookmarks.update(bookmark.id, { title: editTitle });
        showToast(`已重命名为「${editTitle}」`);
        await loadBookmarks();
      } catch (e) {
        error = `错误：${e.message}。请修改名称或重试。`;
        input?.focus();
        return;
      } finally {
        busy = false;
      }
    }
    editing = false;
    if (restoreFocus) {
      await tick();
      (renameButton || document.querySelector('[role=searchbox]'))?.focus();
    }
  }

  function handleKey(event) {
    if (busy || event.isComposing) return;
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      if (event.key === 'Enter') confirmRename(true);
      else cancelRename();
    }
  }

  function openMoveDialog() {
    folderPickerBookmarkId.set(bookmark.id);
    folderPickerOpen.set(true);
  }
</script>

<article bind:this={item} class:card class:row={!card}>
  {#if editing}
    <input type="text" aria-label="书签名称" aria-invalid={!!error} readonly={busy}
      bind:this={input} bind:value={editTitle} on:input={() => error = ''}
      on:keydown={handleKey} on:blur={() => confirmRename(false)} />
  {:else}
    <button class="open" on:click={open}>
      {#if !faviconFailed && faviconUrl}
        <img src={faviconUrl} alt="" on:error={() => faviconFailed = true} width="18" height="18" />
      {:else}
        <span class="initial" aria-hidden="true">{getInitial(bookmark.title)}</span>
      {/if}
      <span class="truncate">{title}</span>
      <small class="truncate">{bookmark.url}</small>
    </button>
  {/if}
  {#if error && !deleting}<p role="alert" class="caption error">{error}</p>{/if}
  <div class="meta caption">
    {#if card}
      {#if date}
        <span>添加于 {date}</span>
        {#if bookmark.visitCount > 0}<span>访问 {bookmark.visitCount} 次</span>{/if}
      {/if}
    {:else}
      <span>{date}</span>
      <span>{bookmark.visitCount > 0 ? bookmark.visitCount + 'x' : ''}</span>
    {/if}
  </div>
  <div class="actions">
    <button class="icon" bind:this={renameButton} disabled={busy} on:click={startRename}
      aria-label="重命名" title="重命名"><Icon name="rename" /></button>
    <button class="icon" id="move-{bookmark.id}" disabled={busy} on:click={openMoveDialog}
      aria-label="移动" title="移动" aria-haspopup="dialog"><Icon name="folder" /></button>
    <button class="icon" disabled={busy} on:click={() => { deleting = true; error = ''; }}
      aria-label="删除" title="删除" aria-haspopup="dialog"><Icon name="trash" /></button>
  </div>

  {#if deleting}
    <Dialog title="删除" dismiss={() => { deleting = false; error = ''; }} {busy}>
      <p class="question">确定删除「{bookmark.title || bookmark.url}」？</p>
      {#if error}<p role="alert" class="caption error">{error}</p>{/if}
      <button slot="action" class="danger secondary" disabled={busy} on:click={deleteBookmark}>删除</button>
    </Dialog>
  {/if}
</article>

<style>
  article {
    display: grid;
    align-items: center;
    gap: 8px;
    transition: var(--state);
  }
  .card {
    background: var(--surface);
    border-radius: 14px;
    padding: 12px 16px 8px;
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .open {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) minmax(0, 40%);
    font: var(--body);
    text-align: left;
    padding: 0;
    border-radius: 8px;
  }
  .open:hover { background: transparent; color: var(--primary); }
  .initial, img { border-radius: 4px; }
  .initial {
    color: var(--muted);
    background: var(--field);
    text-align: center;
    font: var(--caption);
  }
  .card .open, .card input {
    grid-column: 1 / -1;
    grid-template-columns: 18px minmax(0, 1fr);
    row-gap: 4px;
    min-height: var(--control-h);
  }
  .card small { grid-column: 1 / -1; }
  .card:is(:hover, :focus-within) { background: var(--hover); }
  .card .icon:hover { background: var(--surface); }
  .actions { display: flex; gap: 8px; }
  .actions button:last-child:is(:hover, :focus-visible) { color: var(--danger); }
  .card .meta { display: grid; overflow-wrap: anywhere; }
  .row {
    min-height: var(--row-h);
    padding: 4px var(--inset);
    grid-template-columns: minmax(0, 1fr) auto auto;
    position: relative;
    border-radius: 8px;
  }
  .row:not(:last-child)::after {
    content: '';
    position: absolute;
    inset: auto var(--inset) 0 calc(var(--inset) + 26px);
    height: 1px;
    background: var(--divider);
  }
  .row:is(:hover, :focus-within) { background: var(--hover); }
  .row:is(:hover, :focus-within)::after,
  .row:has(+ .row:is(:hover, :focus-within))::after { visibility: hidden; }
  .row .icon:hover { background: var(--surface); }
  .row .meta { display: flex; gap: 8px; text-align: right; }
  .row .meta span { min-width: 76px; }
  .row .meta span:last-child { min-width: 40px; }
  input {
    min-height: var(--control-h);
    background: var(--surface);
    padding-inline: 8px;
    border: 1px solid var(--outline);
  }
  input[aria-invalid=true] { border-color: var(--danger); }
  .error { grid-column: 1 / -1; grid-row: 2; overflow-wrap: anywhere; }
  .question { overflow: auto; }

  @media (hover: hover) {
    .actions { opacity: 0; transition: opacity 120ms ease-out; }
    article:is(:hover, :focus-within) .actions { opacity: 1; }
  }
  @container page (width < 700px) {
    .row .meta span:first-child { display: none; }
    .row .open { grid-template-columns: 18px minmax(0, 1fr); }
    .row small { display: none; }
  }
  @container page (width < 560px) {
    .actions { opacity: 1; }
  }
  @container page (width < 400px) {
    .row .meta { display: none; }
    .row { grid-template-columns: minmax(0, 1fr) auto; }
  }
</style>
