# GraphSandbox

**Try it online: [brencemoore.github.io/GraphSandbox](https://brencemoore.github.io/GraphSandbox/)**

GraphSandbox is a free browser app for drawing simple graphs and analyzing them. Click to add nodes, connect them with edges, give edges values, directions and capacities, and see the graph's matrices, eigenvalues, centralities, structural properties and maximum flow. Euler and Hamilton routes, connected components, the bipartite check, shortest paths and maximum flow can be watched step by step on the canvas. Graphs can be saved as images or as data files that other graph tools, such as NetworkX, Gephi and igraph, can open.

It's meant for exploring graph theory by hand: build a small graph, change it, and watch the math change with it.


## Running It

You need [Node.js](https://nodejs.org/) (for npm) and [Python 3](https://www.python.org/).

Install the libraries (first time only):

```bash
npm install
```

Start the local server:

```bash
npm start
```

Then open http://localhost:8000. Press Ctrl+C in the terminal to stop the server.

Before deploying, run `npm run stamp`. It gives the app's scripts and stylesheet in `index.html` and the guide pages a new `?v=` version, so visitors' browsers download all the changed files together instead of mixing new ones with older cached copies.

The guide pages (`max-flow/`, `euler-path/`, `hamilton-cycle/`, `graph-isomorphism/`) and `sitemap.xml` are generated from `scripts/pages.js`. After changing it, run `npm run pages` and commit the result.

- **Serve it, don't double-click it:** opening `index.html` directly won't work, because the Python engine can't load from a file. `npm start` runs a small server (`scripts/serve.py`) that serves the files correctly.
- **Internet needed for analysis:** the Python packages (NumPy, SciPy, NetworkX) are downloaded from Pyodide's CDN. To keep the page fast, Python starts loading on your first click, tap or key press. The status dot in the header turns green when it's ready, usually within 10–15 seconds, and you can keep drawing meanwhile.


## Using It

### Tools

| Tool | What it does |
|---|---|
| **Select** | Click a node or edge to select it. Drag on empty canvas to highlight an area; every node and edge it touches is selected; hold Shift to add to the selection. Drag a selected node or edge to move everything selected, including both ends of every selected edge. Drag an edge label to move just the label (for example out of the way of other edges); when it no longer touches its edge, a dashed line aimed at the label's center joins it to a dot on its edge, at the last spot the label touched it. A moved label keeps its place relative to the edge: when the edge's nodes move, it turns and stretches along with the edge. Double-click a moved label to put it back. Label positions are kept by undo, in saved JSON, GraphML, GML and CSV edge list files, and the leader lines appear in saved pictures. |
| **Add node** | Click empty canvas to add a node. Drag empty canvas to pan. |
| **Connect nodes** | Drag from one node to another, or click one and then the other, to add an edge. Nodes don't move with this tool. Drag empty canvas to pan. |
| **Pan canvas** | Drag anywhere to move the view. |
| **Directed / Undirected** | Shows whether new edges are directed and switches it, like the directed edges setting in Settings. Switching to undirected makes every edge undirected; Undo brings their directions back. |
| **Delete** | Deletes everything selected. |

- **Adding nodes:** double-click empty canvas in Select or Connect nodes to add a node.
- **Zooming:** the mouse wheel zooms in every tool; the zoom buttons are in the bottom-right corner.
- **Simple graphs only:** loops and duplicate edges aren't allowed. Edges are undirected unless you make them directed (see below).

### Keyboard Shortcuts

| Keys | Action |
|---|---|
| Delete / Backspace | Delete the selection |
| Esc | Clear the selection, or cancel an edge being drawn |
| Ctrl+Z | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Redo |

### Naming Nodes and Editing Edges

Select a single node or edge and a small panel appears in the top-left of the canvas.

- **Nodes:** you can rename them.
- **Edges:** you can give them a name, a numeric value, a direction, a flow and a capacity.
- **Values are weights:** they're used in the analysis. Blank values count as 1.
- **Direction:** **Both ways** (undirected), or pointing either way between its two nodes; directed edges have an arrow. With **New edges are directed** on in Settings:
  - A new edge points from the node you start at to the one you end at.
  - Edges that go both ways have an arrow at each end.
  - Connecting two nodes that already share an edge redirects it: against a one-way edge (from b to a along a → b) it goes both ways, and along a two-way edge it points only the new way.
  - Turning the setting off makes every edge undirected (undo brings the directions back).
- **Flow and capacity:** shown on the edge as the ordered pair (flow, capacity), with `_` for a blank: a blank flow is 0 and a blank capacity has no limit. The Flow tab uses them.

### Analysis

Click **Analyze** to open the analysis panel. Results are calculated when the panel opens and whenever you pick a different output; after editing, press **Refresh**. Turn on automatic updates in Settings to recalculate after every edit. Tabs you don't use can be hidden in Settings; hidden tabs are never calculated.

| Tab | Contents |
|---|---|
| **Metrics** | Node, edge and component counts, density, connectivity, the fewest edges and fewest nodes whose removal disconnects the graph (with an example cut), degree sequence, diameter, radius, girth, whether the graph is a tree, bipartite or planar, the number of faces when it's planar, plus clustering, transitivity and algebraic connectivity. Connected components, the bipartite check and shortest paths can be watched step by step |
| **Routes** | Whether the graph has an Euler trail, Euler circuit, Hamilton path or Hamilton cycle, each with an example route or the reason there is none, and its steps on the canvas |
| **Centrality** | Degree, betweenness, closeness, harmonic, eigenvector and PageRank, shown as bars |
| **Matrices** | Adjacency, degree, Laplacian, normalized Laplacian, incidence, oriented incidence and distance matrices |
| **Spectral** | Eigenvalues and unit eigenvectors of the adjacency, Laplacian and normalized Laplacian matrices |
| **Flow** | The maximum flow from a source to a sink, its augmenting paths and a minimum cut, worked out step by step on the canvas |

When the graph has directed edges, every tab follows them: a one-way edge counts one way and a two-way edge both ways, and a note under each result says how.

- **Metrics:** strongly and weakly connected, strong components, one-way and two-way edge counts, in- and out-degree sequences, connectivity and diameter along the directions, whether it is acyclic (a DAG) or a rooted tree, and reciprocity. Girth, bipartite, planar, faces, transitivity and algebraic connectivity are about the graph without directions, and say so.
- **Routes:** routes follow the directions, and a two-way edge can be used either way. An Euler route gives each two-way edge the direction that lets every node be left as often as it is entered (found with a maximum flow); when that's impossible the tab names a node that can't be balanced.
- **Centrality:** shortest paths, random walks and eigenvector scores follow the directions; degree centrality adds in- and out-degree.
- **Matrices:** adjacency (rows to columns), degree (out-degrees), Laplacian (D − A), normalized Laplacian (the random-walk Laplacian I − D⁻¹A), oriented incidence and distance matrices follow the directions. The plain incidence matrix ignores them.
- **Spectral:** the eigenvalues of the directed matrices, which can be complex (shown as a + bi).
- **Flow:** works with directed, two-way and mixed graphs; two-way edges carry flow either way.

The Fiedler vector on the canvas ignores directions.

How edge values are used depends on the measure:

- **As connection strengths:** matrices, spectra, eigenvector centrality and PageRank.
- **As distances:** distances, betweenness, closeness, harmonic centrality, diameter and radius.

A note under each result says which applies.

#### Step by Step

Several algorithms can be watched on the canvas. A card at the bottom of the canvas walks through them: use the arrows to move one substep (‹ ›) or one step (« ») at a time, or drag the slider. Colors show what is happening (the card's legend says what each means), badges above vertices show temporary values without changing their names, and edges can show temporary labels. Editing the graph or closing the card ends the walkthrough; on phones the panel closes so the card is visible.

| Where | Walkthrough | What you see |
| --- | --- | --- |
| **Routes** → Show the steps | Euler trail and circuit | Fleury's algorithm: from the start, take an unused edge at each node, skipping bridges (dashed) unless there is no other choice. Edges are numbered in the order they're used; badges count each node's unused edges |
| **Routes** → Show the steps | Hamilton path and cycle | The backtracking search the tab runs: go to the unvisited neighbor with the fewest choices, mark dead ends red and back up. Badges give each node's place in the route. Long searches show their first 600 substeps, then the result |
| **Metrics** → Step by step | Connected components | A breadth-first search from each node not reached yet; badges name each node's component (C1, C2, …) |
| **Metrics** → Step by step | Bipartite check | A breadth-first search that puts neighbors on opposite sides (A and B); an edge inside one side shows the odd cycle in red |
| **Metrics** → Step by step | Shortest paths from a node | Dijkstra's algorithm with edge values as distances (blank = 1): badges show the shortest distance found so far, and the green edges the shortest ways |
| **Flow** | Maximum flow | See below |

When a route can't exist for a simple reason (such as odd degrees or a node of degree 1), its walkthrough shows that reason with the nodes involved in red. With directed edges, the route and shortest-path walkthroughs follow them; the components and bipartite walkthroughs ignore them and say so.

#### Maximum Flow

Pick a source and a sink (nodes named `s` and `t` are picked for you) and press **Find maximum flow**. The tab shows the maximum flow, the augmenting paths and a minimum cut, and the step card walks through the search:

- **Steps and substeps:** each step labels vertices outward from the source, then increases the flow along the augmenting path it found. Each substep scans a vertex, labels a neighbor or skips an edge that can't be used.
- **Vertex labels:** a label such as (a+, 3) appears above a vertex without changing its name: it can get 3 more units from a. (a−, 3) means 3 units of flow from a can be cancelled. The source is labeled (–, ∞).
- **Colors:** the vertex being scanned and the edge being checked are yellow, labeled vertices and the edges that labeled them blue, the augmenting path green and the minimum cut red. Edges that can't be used are dashed.
- **Edges:** each edge shows its flow at that substep as (flow, capacity). Undirected edges carry flow either way, with an arrow showing which way.
- **Starting flow:** the search starts from the flows on the directed edges when they form a valid flow, and from zero otherwise (the tab says why).

#### Routes

Euler and Hamilton routes ignore edge values. Euler routes ignore nodes with no edges. Finding a Hamilton path or cycle can take very long on some graphs, so the search stops after 50,000 steps and shows **Unknown** if it hasn't decided by then. Small and typical graphs are decided right away.

### Comparing Two Graphs

Click **Compare** (on phones: the File menu → **Second workspace**) to open a second workspace beside the first.

- **Active workspace:** click inside a workspace or on its tab in the bar above to make it active; its tab is highlighted. New graph, Open, Save, undo/redo and keyboard shortcuts act on the active workspace. The tools on the left apply to both.
- **Isomorphism:** while two workspaces are open, **Isomorphism** replaces Analyze. It checks whether the two graphs are isomorphic.
  - If they are, it shows how the nodes map onto each other. When both graphs use the same names, the names get subscripts (A₁ ↦ C₂) to tell them apart.
  - If they are not, it gives a reason, such as different degree sequences, and a table of the invariants it compared.
  - Only structure counts: names and edge values are ignored.
  - When either graph has directed edges, both are compared as directed graphs: a directed edge must match one pointing the same way, and a two-way edge another two-way edge. The invariants then include in/out degrees and strong components.
- **Closing:** the × on a workspace's tab closes it and deletes its graph, after asking.
- **Phones:** the two workspaces become tabs; only the active one is shown.

### Saving and Opening

- **Save** shows a preview, then downloads one of these:

  | Format | Opens in |
  |---|---|
  | PNG, JPG | Images of the whole graph, including the lines from moved edge labels |
  | JSON | NetworkX `node_link_graph(data, edges="edges")`, D3 and other JavaScript libraries |
  | GraphML | NetworkX, igraph, Gephi and Cytoscape |
  | GML | NetworkX, igraph and Gephi |
  | CSV edge list | `source, target, name, weight` (plus `flow, capacity` when set, and `label_along, label_across, label_t, label_from` for moved edge labels); works with pandas and `nx.from_pandas_edgelist` |
  | CSV node list | Node names and positions |
  | CSV adjacency matrix | Weighted matrix with node names as headers |

- **Open** loads JSON, GraphML, GML, CSV edge lists, CSV adjacency matrices, CSV node lists (nodes only), and plain-text edge lists (`a b [weight]` per line).
  - Files are converted to simple graphs (no loops or duplicate edges), and you're told what changed.
  - JSON, GraphML, GML and CSV edge lists keep where moved edge labels sit (`label_along` is the share of the way from the `label_from` node, `label_across` the distance to the side, `label_t` where the leader line meets the edge). Other programs ignore these extra fields.
  - JSON, GraphML and GML keep edge directions, flows and capacities. A graph with directed edges is saved as a directed graph, with each undirected edge as a pair of opposite edges; opening it turns such pairs back into undirected edges. CSV and text edge lists are read as undirected.
  - CSV files don't keep the layout: opening a CSV edge list or adjacency matrix arranges the nodes automatically, so save as JSON, GraphML or GML to get the graph back exactly. Opening a CSV node list brings back only its nodes, at their saved positions, since it has no edges. The Save dialog says this when a CSV format is chosen.
  - Files without node positions are laid out automatically.
  - Opening replaces the current graph after asking, and can be undone.
  - Files are limited to 5 MB and 2,000 nodes.

- **New graph** clears the canvas after asking, and can also be undone.

The graph isn't stored anywhere else, so the browser warns you before closing or leaving the page while a graph is on the canvas.

### Help

The **Help** menu in the header (on phones: the File menu) opens **Help & about**, a short guide to the tools, the header buttons and comparing two graphs, and links to the guide pages.

Every header button has a name screen readers announce, Analyze says whether its panel is open, the Python status is read out as it changes, and the first Tab stop is a link that skips to the drawing tools.

### Guide Pages and Start Links

Short pages explain the maximum flow, Euler route, Hamilton route and isomorphism tools, each with a button that opens the app straight onto that tool. They link to each other in their header, and the app links to them from its Help menu:

- [Maximum flow, step by step](https://brencemoore.github.io/GraphSandbox/max-flow/)
- [Euler paths and circuits](https://brencemoore.github.io/GraphSandbox/euler-path/)
- [Hamilton paths and cycles](https://brencemoore.github.io/GraphSandbox/hamilton-cycle/)
- [Graph isomorphism](https://brencemoore.github.io/GraphSandbox/graph-isomorphism/)

Those buttons use options in the app's address, which also work on their own:

- `?example=flow` (or `euler`, `hamilton`, `isomorphism`) loads an example graph.
- `?tab=routes` opens the analysis panel on a tab: `metrics`, `routes`, `centrality`, `matrices`, `spectral` or `flow`.
- `?compare` opens two workspaces side by side and checks them for isomorphism.

For example, `?example=flow&tab=flow` opens the flow example with the Flow tab ready.

### Settings

Settings are saved in your browser and come back when you reopen the page. Changes only apply when you press **Save**; if you close the dialog with unsaved changes (Cancel, ×, Escape or clicking outside), it asks whether to save them, discard them or go back to the settings.

- **Applying changes:** changes apply when you press **Save**; **Cancel** discards them.
- **Analysis:** turn automatic updates on or off (off by default), since recalculating after every edit can slow the page down on large graphs. The Flow tab only runs when you ask. Choose which tabs (Metrics, Routes, Centrality, Matrices, Spectral, Flow) appear in the analysis panel; hidden tabs are never calculated, and hiding Flow ends its walkthrough.
- **Metrics properties…** opens a window for turning each Metrics property on or off; properties that are off are never calculated, which helps on large graphs. Edge and node connectivity can show the number only, or the number with one smallest set of cut edges or cut vertices (finding the set takes longer, especially with directed edges). **Reset to defaults** turns everything back on with the cuts listed. Changes apply when you save Settings.
- **Names:** default names for new nodes and edges: numbers (`1, 2`), letters (`a, b`), capitals (`A, B`), or a prefix of your choice (`v1, v2`, `e1, e2`). Edges can also have no name. Changing a style offers to rename the existing nodes or edges.
- **Edges:** make new edges directed, from the first node to the second (off by default). Turning it off makes every edge undirected.
- **Appearance:** labels, the node and edge counts over the canvas, the dot grid, and dark mode.
- **Grid snapping:** new and moved nodes land on the grid's dots. Turning it on moves the existing nodes onto the grid (undo puts them back); turning it off leaves every node where it is. It is only available while the grid is shown, and hiding the grid turns it off.
- **Fiedler vector:** color the nodes by the Fiedler vector (the Laplacian eigenvector for the second-smallest eigenvalue λ₂), and show its values in the canvas's top-right corner.
  - Positive entries are red and negative entries blue. Entries near 0 are almost white, and larger entries are darker.
  - The list follows the node order, like the Spectral tab's matrices, with each node's color; hover a row to highlight its node. Long lists scroll.
  - The signs split the graph into two well-connected halves, which is the idea behind spectral clustering.
  - Both options are off by default. They recalculate after every edit, which can slow the page down on large graphs.

### Phones and Tablets

The layout works down to small phones such as the iPhone SE.

- **Layout:** the page fits the screen without scrolling, the tools move to a bar at the bottom, and the file actions and help are grouped in a menu.
- **Panels and dialogs:** the analysis panel and dialogs open full screen.
- **Touch:** double-tap to add a node, drag one finger on empty canvas in Select to highlight an area, and pinch to zoom in any tool except Select.


## How It's Built

- **Frontend:** plain JavaScript with no framework, laid out and styled with [Bootstrap](https://getbootstrap.com/) and [Bootstrap Icons](https://icons.getbootstrap.com/), plus a small amount of custom CSS.
- **Graph drawing:** [Cytoscape.js](https://js.cytoscape.org/) draws and edits the graph.
- **Graph math:** runs in Python, in the browser, through [Pyodide](https://pyodide.org/). [NetworkX](https://networkx.org/), [NumPy](https://numpy.org/) and [SciPy](https://scipy.org/) do the analysis and read and write the file formats.
- **Libraries:** installed with npm and copied into `css/` and `js/` by `scripts/copy-dependencies.js`, so the app is a set of static files with no build step.

```
index.html               Page layout
css/style.css            Custom styles (theme colors, tool rail, canvas grid, analysis panel)
js/main.js               Starts the app and connects the controls
js/graph/                One workspace: canvas, tools, selection, naming, undo/redo, edge directions, draggable edge labels, inspector, Fiedler view, step-by-step walkthroughs
js/workspaces.js         One or two workspaces, and which is active
js/analysis/             Python engine, analysis panel, result views, step-by-step buttons, Flow tab
js/*.js                  Settings, save/open dialogs, confirmations, notifications
js/start-link.js         Address options (?example=, ?tab=, ?compare) that open the app on a tool
js/examples.js           Example graphs for those options
js/page-theme.js         Dark mode on the guide pages
py/graph_model.py        The graph from the browser as NetworkX graphs (with directions as arcs)
py/graph_results.py      Result shapes and number formatting
py/graph_math.py         Analysis functions
py/graph_properties.py   Metrics tab properties
py/graph_routes.py       Routes tab
py/graph_traversals.py   Euler and Hamilton routes
py/graph_directed_routes.py  Euler and Hamilton routes along edge directions
py/graph_steps.py        Step-by-step walkthroughs: entry point
py/graph_route_steps.py  Euler and Hamilton routes, step by step
py/graph_search_steps.py Components, bipartite check and shortest paths, step by step
py/step_frames.py        Frames shared by every walkthrough
py/graph_flow.py         Maximum flow, step by step
py/graph_compare.py      Isomorphism check
py/graph_io.py           File import and export
scripts/serve.py         Local development server
scripts/stamp-version.js Versions the app's file links before a deploy
scripts/pages.js         Text of the guide pages
scripts/build-pages.js   Writes the guide pages and sitemap.xml
```

Much of the code in this project was generated with Claude Opus 5.5, Anthropic's AI model, through Claude Code, and then reviewed and directed by the author.


## Issues and Support

Found a bug or have an idea? [Open an issue on GitHub](https://github.com/brencemoore/GraphSandbox/issues/new/choose) (a free GitHub account is needed).

If GraphSandbox is useful to you, you can [buy me a coffee](https://buymeacoffee.com/brence). It's greatly appreciated.


## License

ISC
