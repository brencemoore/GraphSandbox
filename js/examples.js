// Example Graphs
// Small ready-made graphs that links such as ?example=flow open (js/start-link.js), so a feature
// page can drop visitors straight into a working example. Each example is a list of graphs, one per
// workspace; nodes are [label, x, y] and edges [source label, target label, extra edge data].

const ExampleGraphs = (() => {

    const EXAMPLES = {
        // A flow network from s to t; the numbers are capacities.
        flow: [{
            nodes: [["s", 0, 150], ["a", 160, 40], ["b", 160, 260], ["c", 340, 40], ["d", 340, 260], ["t", 500, 150]],
            edges: [
                ["s", "a", { directed: true, capacity: "10" }],
                ["s", "b", { directed: true, capacity: "8" }],
                ["a", "b", { directed: true, capacity: "2" }],
                ["a", "c", { directed: true, capacity: "7" }],
                ["b", "d", { directed: true, capacity: "9" }],
                ["d", "c", { directed: true, capacity: "3" }],
                ["c", "t", { directed: true, capacity: "8" }],
                ["d", "t", { directed: true, capacity: "7" }],
            ],
        }],

        // The "envelope": a house with crossed walls. Two nodes have odd degree, so it has an Euler
        // trail (draw it without lifting the pen) but no Euler circuit.
        euler: [{
            nodes: [["A", 0, 300], ["B", 240, 300], ["C", 240, 120], ["D", 0, 120], ["E", 120, 0]],
            edges: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"], ["A", "C"], ["B", "D"], ["D", "E"], ["C", "E"]],
        }],

        // The cube: every node has degree 3, and it has a Hamilton cycle through all eight corners.
        hamilton: [{
            nodes: [
                ["A", 0, 0], ["B", 300, 0], ["C", 300, 300], ["D", 0, 300],
                ["E", 90, 90], ["F", 210, 90], ["G", 210, 210], ["H", 90, 210],
            ],
            edges: [
                ["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"],
                ["E", "F"], ["F", "G"], ["G", "H"], ["H", "E"],
                ["A", "E"], ["B", "F"], ["C", "G"], ["D", "H"],
            ],
        }],

        // The same five-cycle drawn twice: as a pentagon, and as a five-pointed star.
        isomorphism: [
            {
                nodes: pentagon(["A", "B", "C", "D", "E"]),
                edges: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "E"], ["E", "A"]],
            },
            {
                nodes: pentagon(["1", "2", "3", "4", "5"]),
                edges: [["1", "3"], ["3", "5"], ["5", "2"], ["2", "4"], ["4", "1"]],
            },
        ],
    };


    function pentagon(labels) {
        return labels.map((label, index) => {
            const angle = -Math.PI / 2 + (2 * Math.PI * index) / labels.length;
            return [label, Math.round(150 + 140 * Math.cos(angle)), Math.round(150 + 140 * Math.sin(angle))];
        });
    }


    // Elements for one workspace, in the same shape the canvas uses (see js/open-graph.js).
    function toElements(graph) {
        const ids = new Map(graph.nodes.map(([label], index) => [label, String(index + 1)]));

        const nodes = graph.nodes.map(([label, x, y]) => ({
            group: "nodes",
            data: { id: ids.get(label), label },
            position: { x, y },
        }));

        const edges = graph.edges.map(([source, target, extra = {}]) => ({
            group: "edges",
            data: {
                source: ids.get(source),
                target: ids.get(target),
                name: "",
                value: "",
                directed: false,
                flow: "",
                capacity: "",
                ...extra,
            },
        }));

        return [...nodes, ...edges];
    }


    // The example's graphs as canvas elements, one list per workspace, or null for an unknown name.
    function elementsFor(name) {
        return Object.hasOwn(EXAMPLES, name) ? EXAMPLES[name].map(toElements) : null;
    }


    return { elementsFor };

})();
