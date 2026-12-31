<script>
  import { folderPickerOpen, folderPickerBookmarkId, showToast } from '../stores/settings.js';
  import { folders, loadBookmarks } from '../stores/bookmarks.js';
  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';

  let selectedFolderId = null;
  let busy = false;
  let error = '';

  function close() {
    folderPickerOpen.set(false);
    folderPickerBookmarkId.set(null);
    selectedFolderId = null;
    error = '';
  }

  async function confirmMove() {
    const id = $folderPickerBookmarkId;
    if (!selectedFolderId || !id || busy) return;
    busy = true;
    try {
      await chrome.bookmarks.move(id, { parentId: selectedFolderId });
      showToast('书签已移动');
      await loadBookmarks();
      close();
    } catch (e) {
      error = `错误：${e.message}。请选择其他文件夹或重试。`;
    } finally {
      busy = false;
    }
  }

  function navigate(event) {
    const row = event.currentTarget;
    const next = event.key === 'ArrowDown' ? row.nextElementSibling
      : event.key === 'ArrowUp' ? row.previousElementSibling : null;
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
</script>

{#if $folderPickerOpen}
  <Dialog title="移动到文件夹" dismiss={close} {busy} closable>
    <div class="folder-list" role="group" aria-label="文件夹">
      {#each $folders as folder (folder.id)}
        <button
          aria-pressed={selectedFolderId === folder.id} disabled={busy}
          on:click={() => { selectedFolderId = folder.id; error = ''; }}
          on:keydown={navigate}
          style:padding-left={`calc(var(--inset) + ${Math.min(folder.depth, 6) * 12}px)`}
        >
          <Icon name="folder" />
          <span class="truncate">{folder.title}</span>
          <span class="check"><Icon name="check" /></span>
        </button>
      {/each}
    </div>
    {#if error}<p role="alert" class="caption error">{error}</p>{/if}
    <button slot="action" class="primary" disabled={!selectedFolderId || busy} on:click={confirmMove}>
      移动
    </button>
  </Dialog>
{/if}

<style>
  .folder-list {
    padding: 4px;
    margin: -4px;
    overflow: auto;
    overscroll-behavior: contain;
    scroll-padding: 4px;
  }
  .folder-list button {
    justify-content: flex-start;
    width: 100%;
    border-radius: 8px;
    min-height: var(--row-h);
    font: var(--body);
    text-align: left;
  }
  button[aria-pressed=false] :global(svg) { color: var(--muted); }
  .truncate { flex: 1; }
  .check { display: flex; }
  [aria-pressed=false] .check { visibility: hidden; }
</style>
