<script>
  import BookmarkItem from './BookmarkItem.svelte';
  import GroupHeader from './GroupHeader.svelte';

  export let bookmarks = [];
  export let groups = null;
  export let groupLabels = null;
</script>

<div class="list-wrapper">
  {#if groups}
    {#each Object.entries(groups) as [key, items]}
      <GroupHeader title={groupLabels?.[key] ?? key} count={items.length} />
      <div class="list">
        {#each items as bm (bm.id)}
          <BookmarkItem bookmark={bm} />
        {/each}
      </div>
    {/each}
  {:else}
    <div class="list">
      {#each bookmarks as bm (bm.id)}
        <BookmarkItem bookmark={bm} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .list-wrapper {
    max-width: 960px;
    margin-inline: auto;
  }
  .list {
    background: var(--surface);
    padding: 4px;
    border-radius: 14px;
  }
</style>
