// Feature Pages
// The content of the pages that scripts/build-pages.js writes, one folder per page (e.g. max-flow/).
// Each page explains one tool and links into the app with it open (see js/start-link.js):
// "open" shows an example graph, "empty" starts from a blank canvas; navLabel names the page in the header.
// Text may use <strong> and <em>.

const SITE = "https://brencemoore.github.io/GraphSandbox/";

const PAGES = [
    {
        slug: "max-flow",
        navLabel: "Maximum flow",
        title: "Maximum Flow Calculator with Steps",
        heading: "Maximum flow calculator, step by step",
        description: "Draw a flow network, set edge capacities and find the maximum flow from source to sink. "
            + "Step through every augmenting path and see the minimum cut. Free, in your browser.",
        lead: "Draw a network, give its edges capacities, and watch the maximum flow being found one augmenting path at a time.",
        open: "?example=flow&tab=flow",
        empty: "?tab=flow",
        openLabel: "Open the flow example",
        steps: [
            "Open the example, or draw your own network: click to add nodes, then connect them.",
            "Select an edge and give it a capacity. Directed edges carry flow one way; undirected edges either way.",
            "Pick a source and a sink in the Flow tab and press <strong>Find maximum flow</strong>.",
            "Step through the search: each step labels nodes outward from the source until the sink is reached.",
        ],
        sections: [
            {
                heading: "How the maximum flow is found",
                paragraphs: [
                    "GraphSandbox uses the labeling method of Ford and Fulkerson. Starting from the source, it labels every node that can receive more flow, "
                        + "either along an edge with spare capacity or by cancelling flow on an edge that points back. "
                        + "When the sink is labeled, the labels trace an <em>augmenting path</em>, and the flow along it increases by the smallest spare amount.",
                    "Nodes are labeled in the order they are reached, so each augmenting path is a shortest one (the Edmonds–Karp rule). "
                        + "When the sink can no longer be labeled, the flow is as large as it can be.",
                ],
            },
            {
                heading: "The minimum cut",
                paragraphs: [
                    "When the search stops, the labeled nodes and the rest are separated by a set of full edges: a <em>minimum cut</em>. "
                        + "Its total capacity equals the maximum flow, which is the max-flow min-cut theorem. GraphSandbox highlights those edges on the canvas.",
                ],
            },
        ],
    },
    {
        slug: "euler-path",
        navLabel: "Euler paths",
        title: "Euler Path and Circuit Finder",
        heading: "Euler path and circuit finder",
        description: "Check whether a graph has an Euler path (trail) or Euler circuit, find one, and step through Fleury's algorithm. "
            + "Works with directed and mixed graphs. Free, in your browser.",
        lead: "Find a route that uses every edge exactly once, or see exactly why there isn't one.",
        open: "?example=euler&tab=routes",
        empty: "?tab=routes",
        openLabel: "Open the envelope example",
        steps: [
            "Open the example (the classic envelope you can draw without lifting your pen), or draw your own graph.",
            "The Routes tab says whether the graph has an Euler trail and an Euler circuit, and gives one if it does.",
            "Press <strong>Show the steps</strong> to watch the route being built one edge at a time.",
        ],
        sections: [
            {
                heading: "When does an Euler path exist?",
                paragraphs: [
                    "A connected graph has an <em>Euler circuit</em>, a closed route through every edge once, when every node has even degree. "
                        + "It has an <em>Euler path</em> (also called an Euler trail) when exactly two nodes have odd degree; the path starts at one of them and ends at the other.",
                    "With directed edges, every node must be left as often as it is entered. In a mixed graph, GraphSandbox picks a direction for each two-way edge "
                        + "that balances the nodes, or names a node that can't be balanced.",
                ],
            },
            {
                heading: "Fleury's algorithm",
                paragraphs: [
                    "The walkthrough follows Fleury's algorithm: from the current node, take any unused edge, but never one whose removal would cut off the edges still left, "
                        + "unless there is no other choice. Each step shows the edge chosen and why.",
                ],
            },
        ],
    },
    {
        slug: "hamilton-cycle",
        navLabel: "Hamilton paths",
        title: "Hamilton Path and Cycle Finder",
        heading: "Hamilton path and cycle finder",
        description: "Check whether a graph has a Hamilton path or Hamilton cycle, find one, and step through the backtracking search. "
            + "Works with directed graphs. Free, in your browser.",
        lead: "Find a route that visits every node exactly once, and watch the search try and undo each choice.",
        open: "?example=hamilton&tab=routes",
        empty: "?tab=routes",
        openLabel: "Open the cube example",
        steps: [
            "Open the example (the corners of a cube), or draw your own graph.",
            "The Routes tab says whether the graph has a Hamilton path and a Hamilton cycle, and gives one if it does.",
            "Press <strong>Show the steps</strong> to watch the search move forward and backtrack.",
        ],
        sections: [
            {
                heading: "Hamilton paths and cycles",
                paragraphs: [
                    "A <em>Hamilton path</em> visits every node of a graph exactly once. A <em>Hamilton cycle</em> also returns to where it started. "
                        + "Unlike Euler routes, there is no simple test for them: deciding whether one exists is NP-complete, so in general it takes a search.",
                    "Some graphs can be ruled out without a search. A Hamilton cycle is impossible, for example, when a node has degree 0 or 1, "
                        + "or when removing a single node splits the graph. GraphSandbox says so, and highlights the node, when it can.",
                ],
            },
            {
                heading: "The backtracking search",
                paragraphs: [
                    "The walkthrough extends the route one node at a time. When it reaches a dead end, it backs up and tries the next choice. "
                        + "Each step shows the route so far and the nodes that were tried and rejected.",
                ],
            },
        ],
    },
    {
        slug: "graph-isomorphism",
        navLabel: "Isomorphism",
        title: "Graph Isomorphism Checker",
        heading: "Graph isomorphism checker",
        description: "Draw two graphs and check whether they are isomorphic. Get the node mapping, or the invariant that proves they differ. "
            + "Works with directed graphs. Free, in your browser.",
        lead: "Draw two graphs side by side and find out whether they are the same graph drawn differently.",
        open: "?example=isomorphism&compare",
        empty: "?compare",
        openLabel: "Open the pentagon and star example",
        steps: [
            "Open the example (a pentagon and a five-pointed star), or draw a graph in each of the two workspaces.",
            "Press <strong>Isomorphism</strong> in the header to compare them.",
            "If they are isomorphic, you get the node mapping; if not, the property that tells them apart.",
        ],
        sections: [
            {
                heading: "What isomorphic means",
                paragraphs: [
                    "Two graphs are <em>isomorphic</em> when their nodes can be matched up so that every edge of one becomes an edge of the other. "
                        + "Names, positions and edge values don't matter, only how the nodes are connected. With directed edges, edges must also point the same way.",
                ],
            },
            {
                heading: "How the check works",
                paragraphs: [
                    "First, GraphSandbox compares <em>invariants</em>, properties every pair of isomorphic graphs shares: the numbers of nodes and edges, "
                        + "degree sequences, connected components, triangles, bipartiteness, girth and adjacency eigenvalues. Any difference proves the graphs are not isomorphic.",
                    "If every invariant agrees, it searches for a matching of nodes (NetworkX's VF2++ algorithm) and shows it, or reports that none exists.",
                ],
            },
        ],
    },
];


module.exports = { SITE, PAGES };
