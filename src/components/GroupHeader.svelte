<script>
  import { focusIfClipped } from '../lib/labels.js';

  export let title;
  export let count = 0;
</script>

<h2>
  <span class="truncate" use:focusIfClipped={title}>{title}</span>
  <span class="caption">{count}</span>
</h2>

<style>
  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  h2:not(:first-child) { margin-top: 24px; }
</style>
