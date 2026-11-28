"""Euler and Hamilton routes for graphs with directed edges (the undirected ones are in py/graph_traversals.py).

A route follows each directed edge its own way; a two-way edge can be used either way (once).

Euler: an Euler circuit needs a direction for every two-way edge so that each node is left as often
as it is entered. Finding one is a flow problem: start with the two-way edges as drawn, and turning
one around moves 2 units of imbalance from its tail to its head, so a maximum flow from the nodes
with too many edges leaving to those with too many arriving says which to turn. An Euler trail
between the two odd-degree nodes is a circuit through an extra two-way edge joining them.

Hamilton: the same backtracking search as for undirected graphs, along arcs(graph), after the
undirected obstacles and those that come from directions (a node nothing leads into or out of).
"""

import networkx as nx

from graph_model import arcs
from graph_traversals import (
    HAMILTON_CYCLE_FOUND, HAMILTON_CYCLE_NONE, HAMILTON_PATH_FOUND, HAMILTON_PATH_NONE,
    edge_subgraph, euler_obstacle, found, listed, not_found, nodes_with, odd_degree_vertices,
    hamilton_cycle_obstacle, hamilton_path_obstacle, search_result,
)


SUPPLY, DEMAND = ("supply",), ("demand",)  # tuples can't clash with node ids, which are strings


# Euler: choosing directions for the two-way edges

def edge_list(graph, extra=None):
    """Each edge as (tail, head, id, one_way), as drawn; extra is a two-way edge (a, b) to add (id None)."""
    edges = [(data["tail"], b if data["tail"] == a else a, data["id"], data["directed"]) for a, b, data in graph.edges(data=True)]
    return edges + ([(extra[0], extra[1], None, False)] if extra else [])


def imbalances(graph, edges):
    """Edges leaving minus edges arriving at each node, with the two-way edges as drawn."""
    balance = {vertex: 0 for vertex in graph}
    for tail, head, _, _ in edges:
        balance[tail] += 1
        balance[head] -= 1
    return balance


def turned_edges(graph, edges):
    """Which two-way edges (by index) to turn around so every node balances, or None when no choice does."""
    balance = imbalances(graph, edges)
    network = nx.DiGraph()
    needed = 0

    for vertex, amount in balance.items():
        if amount > 0:
            network.add_edge(SUPPLY, vertex, capacity=amount // 2)
            needed += amount // 2
        elif amount < 0:
            network.add_edge(vertex, DEMAND, capacity=-amount // 2)

    # Turning a two-way edge drawn tail → head carries one unit from tail to head.
    for index, (tail, head, _, one_way) in enumerate(edges):
        if not one_way:
            if not network.has_edge(tail, head):
                network.add_edge(tail, head, capacity=0, indexes=[])
            network.edges[tail, head]["capacity"] += 1
            network.edges[tail, head]["indexes"].append(index)

    if needed == 0:
        return set()

    value, flows = nx.maximum_flow(network, SUPPLY, DEMAND)
    if value < needed:
        return None

    turned = set()
    for tail, targets in flows.items():
        for head, amount in targets.items():
            if amount and tail != SUPPLY and head != DEMAND:
                turned.update(network.edges[tail, head]["indexes"][:amount])
    return turned


def oriented(graph, edges, turned):
    """The edges as a MultiDiGraph pointing the chosen ways; each arc keeps its edge's id."""
    multigraph = nx.MultiDiGraph()
    multigraph.add_nodes_from(graph.nodes(data=True))
    names = {data["id"]: data["name"] for _, _, data in graph.edges(data=True)}

    for index, (tail, head, edge_id, _) in enumerate(edges):
        if index in turned:
            tail, head = head, tail
        multigraph.add_edge(tail, head, id=edge_id, name=names.get(edge_id, ""))

    return multigraph


def one_way_counts(graph, vertex):
    out = arrive = two_way = 0
    for a, b, data in graph.edges(vertex, data=True):
        if not data["directed"]:
            two_way += 1
        elif data["tail"] == vertex:
            out += 1
        else:
            arrive += 1
    return out, arrive, two_way


def balance_problem(graph, label, closed, odd):
    """Why the directions can't balance every node, naming a node when one shows it. A trail's two
    ends (the odd-degree nodes) may be off by one."""
    for vertex in graph:
        out, arrive, two_way = one_way_counts(graph, vertex)
        allowed = two_way + (1 if vertex in odd else 0)

        if abs(out - arrive) > allowed:
            fix = f", and its {two_way} two-way {'edge' if two_way == 1 else 'edges'} can't make up the difference" if two_way else ""
            rule = ("A circuit leaves every node as often as it arrives." if closed else
                    "A trail leaves every node as often as it arrives, except its two ends, which can be off by one.")
            return (f"At {label(vertex)}, {out} one-way {'edge leaves' if out == 1 else 'edges leave'} and {arrive} "
                    f"{'arrives' if arrive == 1 else 'arrive'}{fix}. {rule}"), [vertex]

    route_word = "circuit" if closed else "trail"
    return (f"No choice of directions for the two-way edges lets every node be left as often as it is entered, "
            f"which a {route_word} needs."), []


def euler_orientation(graph, label, closed):
    """For an Euler circuit or trail: {"oriented": MultiDiGraph of the real edges, "start", "reason"},
    or {"obstacle": result, "vertices": [node]} when there is none."""
    obstacle = euler_obstacle(graph)
    if obstacle:
        return {"obstacle": obstacle, "vertices": []}

    odd = odd_degree_vertices(graph)
    if (closed and odd) or len(odd) > 2:
        need = "every node needs even degree" if closed else "at most 2 nodes may have odd degree"
        reason = f"{listed(odd, label)} {'has' if len(odd) == 1 else 'have'} odd degree, but {need}."
        return {"obstacle": not_found(reason), "vertices": odd}

    extra = tuple(odd) if odd else None
    edges = edge_list(graph, extra)
    turned = turned_edges(graph, edges)

    if turned is None:
        reason, vertices = balance_problem(graph, label, closed, odd)
        return {"obstacle": not_found(reason), "vertices": vertices}

    multigraph = oriented(graph, edges, turned)
    start = None

    if extra:
        # The extra edge points from the trail's end to its start; drop it.
        tail, head, key = next((tail, head, key) for tail, head, key, data in multigraph.edges(keys=True, data=True) if data["id"] is None)
        multigraph.remove_edge(tail, head, key)
        start = head

    return {"oriented": multigraph, "start": start}


def euler_route(multigraph, start):
    """A vertex route using every arc once, from start (a trail) or around a circuit."""
    edges_only = multigraph.subgraph(vertex for vertex in multigraph if multigraph.degree(vertex) > 0)
    arcs_used = list(nx.eulerian_path(edges_only, source=start) if start is not None else nx.eulerian_circuit(edges_only))
    return [arcs_used[0][0]] + [head for _, head in arcs_used]


def two_way_note(graph):
    two_way = sum(1 for _, _, directed in graph.edges(data="directed") if not directed)
    return " Two-way edges are used in whichever direction the route needs." if two_way else ""


def directed_euler_circuit(graph, label):
    result = euler_orientation(graph, label, closed=True)
    if "obstacle" in result:
        return result["obstacle"]

    route = euler_route(result["oriented"], None)
    return found(route, label, "Every node can be left as often as it is entered along the directions, and the edges are connected." + two_way_note(graph))


def directed_euler_trail(graph, label):
    result = euler_orientation(graph, label, closed=False)
    if "obstacle" in result:
        return result["obstacle"]

    route = euler_route(result["oriented"], result["start"])
    if result["start"] is None:
        reason = "Every node can be left as often as it is entered, so the trail can be closed into a circuit."
    else:
        reason = f"The trail runs from {label(route[0])} to {label(route[-1])}, the only nodes where edges leaving and arriving differ."
    return found(route, label, reason + two_way_note(graph))


# Hamilton

def no_way_in_or_out(digraph, label):
    """A node with no arc into it or out of it, as (sentence, node), or None."""
    for vertex in digraph:
        if digraph.in_degree(vertex) == 0:
            return f"No edge leads into {label(vertex)}", vertex
        if digraph.out_degree(vertex) == 0:
            return f"No edge leaves {label(vertex)}", vertex
    return None


def directed_hamilton_cycle_obstacle(graph, label):
    """Why no Hamilton cycle along the directions exists, as (result, vertices), or None."""
    obstacle = hamilton_cycle_obstacle(graph, label)
    if obstacle:
        return obstacle

    digraph = arcs(graph)
    blocked = no_way_in_or_out(digraph, label)
    if blocked:
        sentence, vertex = blocked
        return not_found(f"{sentence}, so a cycle can't pass through it."), [vertex]

    if not nx.is_strongly_connected(digraph):
        return not_found("Along the directions, not every node can reach every other, so no cycle can pass through them all."), []

    return None


def ends(digraph, degree):
    return [vertex for vertex in digraph if degree(vertex) == 0]


def directed_hamilton_path_obstacle(graph, label):
    """Why no Hamilton path along the directions exists, as (result, vertices), or None."""
    obstacle = hamilton_path_obstacle(graph, label)
    if obstacle:
        return obstacle

    digraph = arcs(graph)
    sources, sinks = ends(digraph, digraph.in_degree), ends(digraph, digraph.out_degree)

    if len(sources) > 1:
        return not_found(f"{nodes_with(sources, label, 'no edges coming in')}. Each would have to be the start of the path."), sources

    if len(sinks) > 1:
        return not_found(f"{nodes_with(sinks, label, 'no edges going out')}. Each would have to be the end of the path."), sinks

    return None


def directed_hamilton_cycle_starts(graph):
    digraph = arcs(graph)
    return [min(digraph, key=digraph.out_degree)]


def directed_hamilton_path_starts(graph):
    """A node nothing leads into must be the start; otherwise every node is tried, fewest edges out first."""
    digraph = arcs(graph)
    return ends(digraph, digraph.in_degree)[:1] or sorted(digraph, key=digraph.out_degree)


def directed_hamilton_cycle(graph, label):
    obstacle = directed_hamilton_cycle_obstacle(graph, label)
    if obstacle:
        return obstacle[0]

    return search_result(
        arcs(graph), label, directed_hamilton_cycle_starts(graph), closed=True,
        found_reason=HAMILTON_CYCLE_FOUND, none_reason=HAMILTON_CYCLE_NONE,
    )


def directed_hamilton_path(graph, label):
    obstacle = directed_hamilton_path_obstacle(graph, label)
    if obstacle:
        return obstacle[0]

    return search_result(
        arcs(graph), label, directed_hamilton_path_starts(graph), closed=False,
        found_reason=HAMILTON_PATH_FOUND, none_reason=HAMILTON_PATH_NONE,
    )
