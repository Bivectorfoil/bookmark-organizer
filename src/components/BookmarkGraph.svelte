<script>
  import { onDestroy, onMount } from 'svelte';
  import { focusIfClipped, showHint } from '../lib/labels.js';
  import Icon from './Icon.svelte';
  import cytoscape from 'cytoscape';
  import { buildBookmarkGraph, RELATION_TYPES } from '../lib/graph.js';
  import { createFaviconLoader, graphSymbols } from '../lib/graph-icons.js';
  import { showToast } from '../stores/settings.js';

  export let bookmarks = [];

  let graphEl;
  let cy;
  let nodeOrder = [];
  let selectedNode = null;
  let selectedBookmarks = [];
  let expandedNodeIds = new Set();
  let showAllMatches = false;
  let relationFilters = {
    folder: true,
    domain: true,
    topic: true
  };

  $: graph = buildBookmarkGraph(bookmarks, {
    expandedNodeIds,
    relationFilters,
    revealAllBookmarks: showAllMatches
  });

  $: if (cy) {
    renderGraph(graph.elements);
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const loadFavicon = createFaviconLoader();
  let hideHint;

  function cytoscapeStyle() {
    const css = getComputedStyle(graphEl);
    const token = name => css.getPropertyValue('--' + name).trim();
    const symbols = graphSymbols(token('muted'));
    return [
      {
        selector: 'node',
        style: {
          label: 'data(label)',
          'font-family': token('sans'),
          'font-size': 14,
          'text-valign': 'bottom',
          'text-margin-y': 8,
          'text-wrap': 'ellipsis',
          'text-max-width': 112,
          color: token('text'),
          'text-background-color': token('surface'),
          'text-background-opacity': 1,
          'text-background-padding': 2,
          width: 'mapData(count, 1, 40, 32, 56)',
          height: 'mapData(count, 1, 40, 32, 56)',
          'background-color': token('hover'),
          'background-image': node => node.data('favicon') || symbols[node.data('type')],
          'background-width': 18,
          'background-height': 18,
          'border-width': 1.5,
          'border-color': token('muted'),
          'overlay-opacity': 0
        }
      },
      { selector: 'node.folder', style: { shape: 'round-rectangle' } },
      { selector: 'node.domain', style: { shape: 'ellipse' } },
      { selector: 'node.topic', style: { shape: 'hexagon' } },
      {
        selector: 'node.bookmark',
        style: {
          shape: 'diamond',
          // An 18px square needs a 36px diamond plus clearance for the border.
          width: 'mapData(visitCount, 0, 20, 44, 56)',
          height: 'mapData(visitCount, 0, 20, 44, 56)',
          'background-color': token('surface')
        }
      },
      { selector: 'node.expanded', style: { 'border-style': 'double', 'border-width': 4 } },
      {
        selector: 'node.current',
        style: {
          label: node => '✓ ' + node.data('label'),
          'border-width': 3,
          'border-color': token('primary'),
          'background-color': token('selected'),
          color: token('primary'),
          'font-weight': 500
        }
      },
      {
        selector: 'edge',
        style: {
          width: 'mapData(weight, 1, 3, 1, 3)',
          'line-color': token('outline'),
          'curve-style': 'bezier'
        }
      },
      { selector: 'edge.dense', style: { opacity: 0.36 } },
      { selector: 'edge.domain', style: { 'line-style': 'dashed' } },
      { selector: 'edge.topic', style: { 'line-style': 'dotted' } },
      { selector: 'edge.faded', style: { opacity: 0.24 } },
      { selector: 'node.faded', style: {
        color: token('muted'), 'border-color': token('outline'), 'background-color': token('surface')
      } },
      { selector: 'edge.focused', style: { opacity: 1, 'line-color': token('primary') } }
    ];
  }

  function clearHint() {
    hideHint?.();
    hideHint = null;
  }

  function handleGraphKey(event) {
    const nodes = nodeOrder;
    if (!nodes.length) return;
    const index = nodes.findIndex(node => node.id() === selectedNode?.id);
    const { key } = event;
    if (key === 'Escape') {
      clearSelection();
    } else if (key === '+' || key === '-' || key === '=') {
      cy.zoom({ level: cy.zoom() * (key === '-' ? 0.8 : 1.25),
        renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
    } else if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Enter', ' '].includes(key)) {
      const step = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : key.startsWith('Arrow') ? 1 : 0;
      const next = index < 0 ? 0 : (index + step + nodes.length) % nodes.length;
      selectNode(nodes[next]);
    } else return;
    event.preventDefault();
  }

  function initGraph() {
    cy = cytoscape({
      container: graphEl,
      elements: [],
      style: cytoscapeStyle(),
      minZoom: 0.05,
      maxZoom: 2.5,
      wheelSensitivity: 0.18
    });

    cy.on('mouseover', 'node', ({ target }) => {
      clearHint();
      const rect = graphEl.getBoundingClientRect();
      const box = target.renderedBoundingBox({ includeLabels: false });
      hideHint = showHint(graphEl, target.data('fullLabel'), {
        left: rect.left + box.x1, top: rect.top + box.y1, bottom: rect.top + box.y2
      });
    });
    cy.on('mouseout pan zoom', clearHint);
    cy.on('tap', 'node', event => {
      selectNode(event.target);
    });

    cy.on('tap', event => {
      if (event.target === cy) {
        clearSelection();
      }
    });
  }

  function loadNodeIcons() {
    const byId = new Map(bookmarks.map(item => [item.id, item]));
    cy.nodes('.domain, .bookmark').forEach(async node => {
      // Sample visited pages first when a site's home page isn't cached.
      const domain = node.hasClass('domain');
      const pages = domain
        ? node.data('bookmarkIds').map(id => byId.get(id))
            .sort((a, b) => b.visitCount - a.visitCount)
            .slice(0, 3).map(item => item.url)
        : [node.data('url')];
      for (const page of pages) {
        const icon = await loadFavicon(page, domain);
        if (cy.destroyed() || node.removed()) return;
        if (icon) {
          node.data('favicon', icon);
          break;
        }
      }
    });
  }

  function renderGraph(elements) {
    clearHint();
    cy.stop();
    const selectedId = selectedNode?.id;
    cy.elements().remove();
    cy.add(elements);
    loadNodeIcons();
    if (cy.edges().length > 80) cy.edges().addClass('dense');

    if (selectedId && cy.getElementById(selectedId).length) {
      selectNode(cy.getElementById(selectedId), false);
    } else {
      selectedNode = null;
      selectedBookmarks = [];
    }

    runLayout();
  }

  function runLayout() {
    const nodes = cy.nodes();
    nodeOrder = nodes.toArray();
    if (!nodes.length) return;

    // Seed the force layout consistently. Collapsed clusters have no edges.
    const cols = Math.max(1, Math.min(nodes.length, Math.floor(cy.width() / 128)));
    const rows = Math.ceil(nodes.length / cols);
    const visibleRows = Math.min(rows, Math.max(1, Math.floor(cy.height() / 96)));
    const cellWidth = cy.width() / cols;
    const cellHeight = cy.height() / visibleRows;
    // When a whole category would fall below the fold, alternate rows by type.
    // Keep each category's ranking and use the same order for arrow navigation.
    if (!cy.edges().length && rows > visibleRows && !cy.nodes('.bookmark').length) {
      const groups = RELATION_TYPES.map(({ id }) => cy.nodes('.' + id).toArray());
      const firstScreen = nodeOrder.slice(0, cols * visibleRows);
      if (groups.some(group => group.length && !firstScreen.includes(group[0]))) {
        nodeOrder = [];
        for (let i = 0; i < nodes.length; i += cols) {
          for (const group of groups) nodeOrder.push(...group.slice(i, i + cols));
        }
      }
    }
    cy.reset();
    cy.collection(nodeOrder).positions((node, i) => ({
      x: (i % cols + 0.5) * cellWidth,
      y: (Math.floor(i / cols) + 0.5) * cellHeight - 8
    }));

    if (cy.edges().length) {
      cy.layout({
        name: 'cose',
        animate: false,
        fit: false,
        randomize: false,
        nodeRepulsion: 8500,
        idealEdgeLength: 96,
        edgeElasticity: 90,
        nestingFactor: 1.15,
        numIter: 900
      }).run();
      spaceLabels(nodes);
    }
    if (selectedNode) cy.center(cy.getElementById(selectedNode.id));
  }

  // Keep full-size labels apart even when many bookmarks share the same neighbors.
  // Fit remains available to zoom out to the entire network.
  function spaceLabels(nodes) {
    const bounds = nodes.boundingBox({ includeLabels: false });
    const scale = Math.min(1, (cy.width() - 128) / bounds.w, (cy.height() - 96) / bounds.h);
    const positions = [];
    const ordered = nodes.sort((a, b) => b.degree() - a.degree());
    for (const node of ordered) {
      const pos = node.position();
      const x = cy.width() / 2 + (pos.x - bounds.x1 - bounds.w / 2) * scale;
      const y = cy.height() / 2 - 8 + (pos.y - bounds.y1 - bounds.h / 2) * scale;
      let point = { x, y };
      let step = 0;
      // Search outwards from the force-directed position in a spiral.
      while (positions.some(p => Math.abs(p.x - point.x) < 120 && Math.abs(p.y - point.y) < 92)) {
        step += 1;
        const angle = step * 2.4;
        const radius = Math.sqrt(step) * 48;
        point = { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
      }
      positions.push(point);
      node.position(point);
    }
  }

  function selectNode(node, center = true) {
    const data = node.data();
    selectedNode = data;
    selectedBookmarks = data.type === 'bookmark'
      ? bookmarks.filter(bookmark => bookmark.id === data.id.replace('bookmark:', ''))
      : bookmarks.filter(bookmark => data.bookmarkIds?.includes(bookmark.id));

    clearHint();
    cy.elements().removeClass('faded focused current');
    node.addClass('current');
    node.closedNeighborhood().addClass('focused');
    cy.elements().difference(node.closedNeighborhood()).addClass('faded');

    if (center) {
      cy.stop();
      const zoom = Math.max(cy.zoom(), 1);
      if (reducedMotion.matches) {
        cy.zoom(zoom);
        cy.center(node);
      } else {
        cy.animate({ center: { eles: node }, zoom }, { duration: 120, easing: 'ease-out' });
      }
    }
  }

  function clearSelection() {
    selectedNode = null;
    selectedBookmarks = [];
    clearHint();
    cy?.stop().elements().removeClass('faded focused current');
  }

  function toggleRelation(type) {
    relationFilters = {
      ...relationFilters,
      [type]: !relationFilters[type]
    };
  }

  function toggleExpanded(nodeId) {
    const next = new Set(expandedNodeIds);
    if (next.has(nodeId)) {
      next.delete(nodeId);
    } else {
      next.add(nodeId);
    }
    expandedNodeIds = next;
  }

  function fitGraph() {
    if (!cy || cy.elements().length === 0) return;
    cy.stop().fit(undefined, 24);
  }

  function resetGraph() {
    expandedNodeIds = new Set();
    showAllMatches = false;
    clearSelection();
  }

  async function openBookmark(bookmark) {
    try {
      await chrome.tabs.create({ url: bookmark.url });
      showToast(`Opened "${bookmark.title || bookmark.url}"`);
    } catch (e) {
      showToast(`错误：${e.message}`);
    }
  }

  function formatDate(timestamp) {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleDateString();
  }

  function getHostname(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  }

  onMount(() => {
    initGraph();
    const theme = matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = () => cy.style(cytoscapeStyle());
    let width = graphEl.clientWidth;
    let height = graphEl.clientHeight;
    const resize = new ResizeObserver(() => {
      if (width === graphEl.clientWidth && height === graphEl.clientHeight) return;
      width = graphEl.clientWidth;
      height = graphEl.clientHeight;
      cy.resize();
      runLayout();
    });
    resize.observe(graphEl);
    theme.addEventListener('change', updateTheme);
    window.addEventListener('scroll', clearHint, true);
    return () => {
      clearHint();
      resize.disconnect();
      theme.removeEventListener('change', updateTheme);
      window.removeEventListener('scroll', clearHint, true);
    };
  });

  onDestroy(() => {
    cy?.destroy();
  });
</script>

<section class="graph-wrapper">
  <div class="graph-toolbar" role="group" aria-label="Graph controls">
    <div class="metrics">
      <span><strong>{graph.summary.totalBookmarks}</strong> bookmarks</span>
      <span><strong>{graph.summary.folders}</strong> folders</span>
      <span><strong>{graph.summary.domains}</strong> domains</span>
      <span><strong>{graph.summary.topics}</strong> topics</span>
      <span><strong>{graph.summary.bookmarks}</strong> visible</span>
      {#if graph.summary.hiddenBookmarks > 0}
        <span><strong>{graph.summary.hiddenBookmarks}</strong> hidden</span>
      {/if}
    </div>

    <div class="relation-controls" role="group" aria-label="Relation filters">
      {#each RELATION_TYPES as relation}
        <button
          type="button"
          aria-pressed={relationFilters[relation.id]}
          on:click={() => toggleRelation(relation.id)}
        >
          <span class="tick"><Icon name="check" /></span>{relation.label}
        </button>
      {/each}
    </div>

    <div class="graph-actions">
      <label class="show-all">
        <input type="checkbox" bind:checked={showAllMatches} />
        <span>Show bookmarks</span>
      </label>
      <button type="button" on:click={fitGraph}>Fit</button>
      <button type="button" on:click={resetGraph}>Reset</button>
    </div>
  </div>

  <div class="graph-layout">
    <div class="canvas-panel">
      {#if graph.elements.length === 0}
        <div class="empty-graph">
          <strong>No graph data</strong>
          <span>Enable at least one relation type to build the graph.</span>
        </div>
      {/if}
      <!-- Cytoscape renders to canvas. The application owns arrow navigation and zoom. -->
      <!-- svelte-ignore a11y-no-noninteractive-tabindex a11y-no-noninteractive-element-interactions -->
      <div bind:this={graphEl} class="graph-canvas" role="application"
        tabindex={graph.elements.length ? 0 : -1} on:keydown={handleGraphKey}
        aria-label="Bookmark relationship graph。方向键切换节点，加减键缩放，Esc 取消选择。"></div>
    </div>

    <aside class="detail-panel" aria-label="Selected graph node">
      {#if selectedNode}
        <div class="node-heading" aria-live="polite">
          <span class="node-type">{selectedNode.type}</span>
          <h2 class="truncate" use:focusIfClipped={selectedNode.id}>{selectedNode.fullLabel || selectedNode.label}</h2>
        </div>

        {#if selectedNode.type === 'bookmark'}
          {#each selectedBookmarks as bookmark}
            <div class="bookmark-detail">
              <p>{bookmark.url}</p>
              <dl>
                <div>
                  <dt>Folder</dt>
                  <dd>{bookmark.path}</dd>
                </div>
                <div>
                  <dt>Added</dt>
                  <dd>{formatDate(bookmark.dateAdded)}</dd>
                </div>
                <div>
                  <dt>Visits</dt>
                  <dd>{bookmark.visitCount || 0}</dd>
                </div>
              </dl>
              <button type="button" class="primary" on:click={() => openBookmark(bookmark)}>
                Open bookmark
              </button>
            </div>
          {/each}
        {:else}
          <div class="cluster-summary">
            <span>{selectedNode.count} linked bookmarks</span>
            <span>{selectedNode.visitCount || 0} recorded visits</span>
          </div>

          <button type="button" class="primary" on:click={() => toggleExpanded(selectedNode.id)}>
            {expandedNodeIds.has(selectedNode.id) ? 'Collapse bookmarks' : 'Expand bookmarks'}
          </button>

          <div class="linked-list">
            {#each selectedBookmarks.slice(0, 12) as bookmark}
              <button type="button" on:click={() => openBookmark(bookmark)}>
                <span class="truncate">{bookmark.title || bookmark.url}</span>
                <small class="truncate">{getHostname(bookmark.url)}</small>
              </button>
            {/each}
            {#if selectedBookmarks.length > 12}
              <p>{selectedBookmarks.length - 12} more hidden in this cluster.</p>
            {/if}
          </div>
        {/if}
      {:else}
        <div class="empty-detail">
          <span class="node-type">graph</span>
          <h2>Explore clusters</h2>
          <p>Click a folder, domain, or topic node to inspect its bookmarks. Expand a cluster when you need the individual pages in the graph.</p>
        </div>
      {/if}
    </aside>
  </div>
</section>

<style>
  .graph-wrapper {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
  }
  .graph-toolbar, .metrics, .relation-controls, .graph-actions, .show-all {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .graph-toolbar, .graph-canvas, .detail-panel {
    background: var(--surface);
    border-radius: 14px;
  }
  .graph-toolbar {
    padding: 12px;
    gap: 8px 16px;
  }
  .metrics {
    margin-right: auto;
    font: var(--caption);
    color: var(--muted);
  }
  strong { color: var(--text); font-weight: 500; }
  .relation-controls button, .graph-actions button { padding-inline: 8px; }
  .tick { display: flex; }
  [aria-pressed=false] .tick { visibility: hidden; }
  .show-all {
    cursor: pointer;
    min-height: var(--control-h);
    font: var(--control);
  }
  input { width: 16px; height: 16px; accent-color: var(--primary); }
  .graph-layout {
    flex: 1;
    min-height: 320px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(256px, 24%);
    grid-template-rows: minmax(0, 1fr);
    gap: 16px;
  }
  .canvas-panel { position: relative; }
  .graph-canvas, .empty-graph {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  .empty-graph {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 8px;
    padding: var(--pad);
    color: var(--muted);
    z-index: 1;
    pointer-events: none;
  }
  .empty-graph strong { font: var(--heading); }
  .detail-panel {
    padding: 16px;
    overflow: auto;
    overflow-wrap: anywhere;
    scroll-padding: 8px;
  }
  .node-heading, .empty-detail, .cluster-summary, dl {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .node-type, dt, .cluster-summary, .linked-list p {
    font: var(--caption);
    color: var(--muted);
  }
  .cluster-summary { margin-block: 16px; }
  .empty-detail p, .bookmark-detail p { color: var(--muted); }
  .primary { width: 100%; }
  .bookmark-detail { display: grid; gap: 16px; margin-top: 16px; }
  .linked-list { margin-top: 16px; }
  .linked-list button {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    text-align: left;
    gap: 0;
    width: 100%;
    min-height: var(--row-h);
    padding: 4px 8px;
    font: var(--body);
    border-radius: 8px;
  }
  @container page (width < 800px) {
    .graph-wrapper { height: auto; }
    .graph-layout {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: max(280px, 46dvh) auto;
    }
  }
  @container page (width < 560px) {
    .graph-toolbar { padding: 8px; }
    .detail-panel { padding: 12px; }
    .relation-controls, .graph-actions { width: 100%; }
    .relation-controls button { padding-inline: 4px; flex: auto; }
    .show-all { margin-right: auto; }
    .tick { width: 16px; }
    .tick :global(svg) { width: 16px; }
  }
  @container page (width < 360px) {
    .relation-controls button { gap: 8px; padding-inline: 0; }

  }
</style>
