<script>
  import { fadeOut } from '../lib/motion.js';
  import { toasts } from '../stores/settings.js';
</script>

<div class="notifications" role="status">
  {#each $toasts as toast (toast.id)}
    <div out:fadeOut class="toast" class:error={toast.message.startsWith('错误：')}>{toast.message}</div>
  {/each}
</div>

<style>
  .notifications {
    position: fixed;
    inset: auto 12px var(--pad);
    pointer-events: none;
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 8px;
    z-index: 5;
  }
  .toast {
    position: static;
    font: var(--control);
    max-height: 30dvh;
    overflow: hidden;
    animation: appear 160ms ease-out;
  }
  .error { color: var(--danger); background: var(--surface); border: 1px solid currentColor; }
  @keyframes appear { from { opacity: 0; } }
</style>
