<script>
  import { fadeOut } from '../lib/motion.js';
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';

  export let title;
  export let dismiss;
  export let busy;
  export let closable = false;
  let dialog;

  onMount(() => {
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      // Moving a bookmark to another group replaces its original button.
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
      else if (trigger.id) document.getElementById(trigger.id)?.focus();
    };
  });

  function close() {
    if (!busy) dismiss();
  }
</script>

<!-- The native dialog handles focus containment and keyboard cancellation. -->
<!-- svelte-ignore a11y-no-noninteractive-element-interactions a11y-click-events-have-key-events -->
<dialog out:fadeOut bind:this={dialog} aria-label={title} on:cancel|preventDefault={close}
  on:click={event => { if (event.target === dialog) close(); }}>
  <div class="panel">
    <div class="heading">
      <h2>{title}</h2>
      {#if closable}
        <button class="icon" on:click={close} aria-label="关闭" title="关闭" disabled={busy}>
          <Icon name="close" />
        </button>
      {/if}
    </div>
    <slot />
    <div class="actions">
      <button class="secondary" disabled={busy} on:click={close}>取消</button>
      <slot name="action" />
    </div>
  </div>
</dialog>

<style>
  dialog {
    margin: auto;
    width: min(400px, 100% - 2 * var(--pad));
    max-width: none;
    max-height: none;
    border: none;
    border-radius: 14px;
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
    animation: appear 160ms ease-out;
  }
  dialog::backdrop { background: rgb(0 0 0 / 26%); animation: appear 160ms ease-out; }
  .panel {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: var(--pad);
    max-height: min(520px, 100dvh - 24px);
    overflow-wrap: anywhere;
    text-align: left;
  }
  .heading, .actions {
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: space-between;
  }
  .actions { justify-content: flex-end; }
  @keyframes appear { from { opacity: 0; } }
</style>
