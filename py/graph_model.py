"""The graph the browser sends, as NetworkX graphs, with helpers every analysis module shares.

The browser sends {"nodes": [{"id", "label"}], "edges": [{"id", "source", "target", "name", "value",
"directed", ...}]}. build_graph makes a simple undirected nx.Graph; each edge keeps its id, name,
weight (its value, blank = 1), whether it is directed and its tail (where it was drawn from, which
is where a directed edge starts). arcs turns that into an nx.DiGraph: a directed edge is one arc,
any other edge two (it goes both ways). Analyses use arcs when the graph has directed edges.
"""

import networkx as nx


WEIGHT = "weight"


# Building

def build_graph(graph_data):
    graph = nx.Graph()
    graph.graph["weighted"] = any(edge["value"] is not None for edge in graph_data["edges"])
    graph.graph["directed_edges"] = any(edge.get("directed") for edge in graph_data["edges"])

    for node in graph_data["nodes"]:
        graph.add_node(node["id"], label=node["label"])

    for edge in graph_data["edges"]:
        weight = 1 if edge["value"] is None else edge["value"]
        graph.add_edge(
            edge["source"], edge["target"], id=edge.get("id"), name=edge["name"], weight=weight,
            tail=edge["source"], directed=bool(edge.get("directed")),
        )

    return graph


def drawn_way(graph, edge):
    """The edge's ends in the order it was drawn (for a directed edge, the way it points)."""
    a, b = edge
    return (a, b) if graph.edges[edge]["tail"] == a else (b, a)


def arcs(graph):
    """The graph as a NetworkX DiGraph: directed edges one way, the rest both ways. Arcs keep their edge's data."""
    digraph = nx.DiGraph(**graph.graph)
    digraph.add_nodes_from(graph.nodes(data=True))

    for edge in graph.edges:
        tail, head = drawn_way(graph, edge)
        data = graph.edges[edge]
        digraph.add_edge(tail, head, **data)

        if not data["directed"]:
            digraph.add_edge(head, tail, **data)

    return digraph


def following_directions(graph):
    """arcs(graph) when the graph has directed edges, otherwise the graph itself."""
    return arcs(graph) if has_directed_edges(graph) else graph


# Questions

def has_directed_edges(graph):
    return graph.graph["directed_edges"]


def is_weighted(graph):
    return graph.graph["weighted"]


def has_negative_weights(graph):
    return any(weight < 0 for _, _, weight in graph.edges(data=WEIGHT))


# Labels

def vertices(graph):
    return list(graph.nodes)


def vertex_label(graph, vertex):
    return graph.nodes[vertex]["label"]


def vertex_labels(graph):
    return [vertex_label(graph, vertex) for vertex in graph.nodes]


def edge_label(graph, edge):
    """The edge's name, or 'a–b' (or 'a→b' for a directed edge) from its ends' labels."""
    source, target = edge
    data = graph.edges[edge]
    arrow = "→" if data.get("directed") else "–"
    return data["name"] or f"{vertex_label(graph, source)}{arrow}{vertex_label(graph, target)}"
