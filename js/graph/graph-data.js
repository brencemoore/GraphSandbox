// Graph Data
// Plain-object form of the graph that is sent to Python for analysis and export.

const GraphData = (() => {

    // Blank numbers (edge values, flows and capacities) are sent as null, e.g. so Python can treat a blank value as weight 1.
    // Graphs made before flows existed have no flow or capacity at all.
// labelAlong / labelAcross are where the edge's label was dragged to, relative to the edge, and labelT
// where along the edge its leader line points (js/graph/label-drag.js); null when the label wasn't moved.
    function edgeNumber(edge, key) {
        const value = edge.data(key) ?? "";
        return value === "" ? null : Number(value);
    }


    // Nodes are listed in numeric id order so matrix rows follow creation order.
    function serialize(cy) {
        const nodes = cy.nodes()
            .sort((a, b) => Number(a.id()) - Number(b.id()))
            .map(node => ({
                id: node.id(),
                label: node.data("label"),
                x: Math.round(node.position("x")),
                y: Math.round(node.position("y")),
            }));

        const edges = cy.edges().map(edge => ({
            id: edge.id(),
            source: edge.source().id(),
            target: edge.target().id(),
            name: edge.data("name"),
            value: edgeNumber(edge, "value"),
            directed: Boolean(edge.data("directed")),
            flow: edgeNumber(edge, "flow"),
            capacity: edgeNumber(edge, "capacity"),
            labelAlong: edge.data("labelAlong") ?? null,
            labelAcross: edge.data("labelAcross") ?? null,
            labelT: edge.data("labelT") ?? null,
        }));

        return { nodes, edges };
    }


    return { serialize };

})();
