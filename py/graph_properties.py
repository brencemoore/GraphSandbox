"""The Metrics tab's properties of a graph.

Undirected graphs get graph_properties' usual list. A graph with directed edges gets the directed
version: connectivity follows the directions (strongly or weakly connected), degrees split into in
and out, and diameter and radius follow the directions. A two-way edge counts both ways. Properties
that only make sense without directions (bipartite, planar, girth, algebraic connectivity) say
that they ignore them.
"""

from itertools import combinations, islice

import networkx as nx
import numpy as np

from graph_model import WEIGHT, arcs, has_directed_edges, has_negative_weights, is_weighted, vertex_label, edge_label
from graph_results import INFINITY, format_value, with_note


MAX_CUT_LABELS = 6
MAX_CUT_TRIES = 20_000

PROPERTIES_NOTE = "Diameter, radius and algebraic connectivity use edge values (blank = 1)."
DIRECTED_NOTE = "Connectivity, degrees, diameter and radius follow edge directions; two-way edges count both ways."
IGNORING = " (ignoring directions)"


# Structure

def algebraic_connectivity(graph):
    if graph.number_of_nodes() < 2:
        return 0
    laplacian = nx.laplacian_matrix(graph, weight=WEIGHT).toarray()
    return np.sort(np.linalg.eigvalsh(laplacian))[1]


def degree_sequence(graph):
    return ", ".join(str(degree) for degree in sorted((degree for _, degree in graph.degree), reverse=True))


def cut_text(size, labels):
    """'2 (cut a, b)', listing at most MAX_CUT_LABELS of the cut's members."""
    shown = sorted(labels)[:MAX_CUT_LABELS]
    more = ", …" if len(labels) > MAX_CUT_LABELS else ""
    return f"{size} (cut {', '.join(shown)}{more})"


def arc_label(digraph, arc):
    """An arc of arcs(graph) as 'a→b' (or its edge's name), since a two-way edge has an arc each way."""
    tail, head = arc
    return digraph.edges[arc]["name"] or f"{vertex_label(digraph, tail)}→{vertex_label(digraph, head)}"


def edge_connectivity(graph, connected):
    """Fewest edges whose removal disconnects the graph (for a DiGraph, strongly), with one such set."""
    if graph.number_of_nodes() < 2:
        return "— (one node)"

    if not connected:
        return "0 (already disconnected)"

    if graph.is_directed():
        labels = [arc_label(graph, arc) for arc in nx.minimum_edge_cut(graph)]
        return cut_text(len(labels), labels)

    order = {vertex: index for index, vertex in enumerate(graph.nodes)}
    cut = [tuple(sorted(edge, key=order.get)) for edge in nx.minimum_edge_cut(graph)]
    return cut_text(len(cut), [edge_label(graph, edge) for edge in cut])



def node_connectivity(graph, connected):
    """Fewest nodes whose removal disconnects the graph, with one such set."""
    nodes = graph.number_of_nodes()

    if nodes < 2:
        return "— (one node)"

    if not connected:
        return "0 (already disconnected)"

    pairs = nodes * (nodes - 1) if graph.is_directed() else nodes * (nodes - 1) // 2
    if graph.number_of_edges() == pairs:
        return "None (complete graph)"

    cut = directed_node_cut(graph) if graph.is_directed() else nx.minimum_node_cut(graph)

    if cut is None:
        return nx.node_connectivity(graph)

    return cut_text(len(cut), [vertex_label(graph, vertex) for vertex in cut])


def directed_node_cut(digraph):
    """Fewest nodes whose removal leaves the rest not strongly connected (NetworkX's own search can
    miss these), or None when the search gives up on a large graph."""
    size = nx.node_connectivity(digraph)

    for cut in islice(combinations(digraph, size), MAX_CUT_TRIES):
        rest = digraph.subgraph(set(digraph) - set(cut))
        if len(rest) > 1 and not nx.is_strongly_connected(rest):
            return cut

    return None


def path_extent(graph, measure, connected):
    """Diameter or radius: infinite when disconnected, undefined with negative distances."""
    if not connected:
        return INFINITY

    if has_negative_weights(graph):
        return "Needs values ≥ 0"

    return measure(graph, weight=WEIGHT)


def face_count(graph, planar):
    """Faces of a planar drawing, counting the outer region once: Euler's formula V − E + F = 1 + C."""
    if not planar:
        return "Not planar"

    components = nx.number_connected_components(graph)
    return graph.number_of_edges() - graph.number_of_nodes() + components + 1


def undirected_properties(graph):
    connected = nx.is_connected(graph)
    planar = nx.is_planar(graph)

    highlights = [
        ("Nodes", graph.number_of_nodes()),
        ("Edges", graph.number_of_edges()),
        ("Density", round(nx.density(graph), 2)),
        ("Components", nx.number_connected_components(graph)),
    ]

    properties = [
        ("Connected", connected),
        ("Edge connectivity", edge_connectivity(graph, connected)),
        ("Node connectivity", node_connectivity(graph, connected)),
        ("Degree sequence", degree_sequence(graph)),
    ]

    if is_weighted(graph):
        properties.append(("Total edge value", graph.size(weight=WEIGHT)))

    properties += [
        ("Diameter", path_extent(graph, nx.diameter, connected)),
        ("Radius", path_extent(graph, nx.radius, connected)),
        ("Girth", nx.girth(graph)),
        ("Tree", nx.is_tree(graph)),
        ("Bipartite", nx.is_bipartite(graph)),
        ("Planar", planar),
        ("Faces", face_count(graph, planar)),
        ("Average clustering", nx.average_clustering(graph)),
        ("Transitivity", nx.transitivity(graph)),
        ("Algebraic connectivity", algebraic_connectivity(graph)),
    ]

    result = {
        "kind": "properties",
        "title": "Properties",
        "highlights": [[name, format_value(value)] for name, value in highlights],
        "rows": [[name, format_value(value)] for name, value in properties],
    }
    return with_note(result, graph, PROPERTIES_NOTE)


# Directed

def degree_list(degrees):
    return ", ".join(str(degree) for degree in sorted((degree for _, degree in degrees), reverse=True))


def directed_properties(graph):
    """Properties of a graph with directed edges, using arcs(graph): a two-way edge counts both ways."""
    digraph = arcs(graph)
    strong = nx.is_strongly_connected(digraph)
    planar = nx.is_planar(graph)
    two_way = sum(1 for _, _, directed in graph.edges(data="directed") if not directed)

    highlights = [
        ("Nodes", graph.number_of_nodes()),
        ("Edges", graph.number_of_edges()),
        ("Density", round(nx.density(digraph), 2)),
        ("Components", nx.number_weakly_connected_components(digraph)),
    ]

    properties = [
        ("Strongly connected", strong),
        ("Weakly connected", nx.is_weakly_connected(digraph)),
        ("Strong components", nx.number_strongly_connected_components(digraph)),
        ("One-way edges", graph.number_of_edges() - two_way),
        ("Two-way edges", two_way),
        ("Edge connectivity", edge_connectivity(digraph, strong)),
        ("Node connectivity", node_connectivity(digraph, strong)),
        ("In-degree sequence", degree_list(digraph.in_degree)),
        ("Out-degree sequence", degree_list(digraph.out_degree)),
    ]

    if is_weighted(graph):
        properties.append(("Total edge value", graph.size(weight=WEIGHT)))

    properties += [
        ("Diameter", path_extent(digraph, nx.diameter, strong)),
        ("Radius", path_extent(digraph, nx.radius, strong)),
        ("Acyclic (DAG)", nx.is_directed_acyclic_graph(digraph)),
        ("Rooted tree (arborescence)", nx.is_arborescence(digraph)),
        ("Reciprocity", nx.reciprocity(digraph) if digraph.number_of_edges() else 0),
        ("Average clustering", nx.average_clustering(digraph)),
        ("Girth" + IGNORING, nx.girth(graph)),
        ("Bipartite" + IGNORING, nx.is_bipartite(graph)),
        ("Planar" + IGNORING, planar),
        ("Faces" + IGNORING, face_count(graph, planar)),
        ("Transitivity" + IGNORING, nx.transitivity(graph)),
        ("Algebraic connectivity" + IGNORING, algebraic_connectivity(graph)),
    ]

    result = {
        "kind": "properties",
        "title": "Properties",
        "note": DIRECTED_NOTE,
        "highlights": [[name, format_value(value)] for name, value in highlights],
        "rows": [[name, format_value(value)] for name, value in properties],
    }
    return with_note(result, graph, PROPERTIES_NOTE)


def graph_properties(graph):
    return directed_properties(graph) if has_directed_edges(graph) else undirected_properties(graph)
