"""Euler and Hamilton routes, worked out step by step for the canvas (see py/step_frames.py).

Euler routes use Fleury's algorithm: from the start, take an unused edge at each node, never one
whose removal would cut off the rest of the unused edges (a bridge) unless it is the only one left.
Hamilton routes show the backtracking search the Routes tab runs (py/graph_traversals.py): extend
the route to the unvisited neighbor with the fewest unvisited neighbors, and back up at dead ends.
When a route can't exist for a simple reason, the walkthrough shows that reason instead.

With directed edges, routes follow the directions (py/graph_directed_routes.py): Euler routes first
give each two-way edge the direction that balances every node, then walk the result; Hamilton routes
search along arcs(graph).
"""

from functools import partial

import networkx as nx

from graph_model import arcs, has_directed_edges
from graph_directed_routes import (
    euler_orientation, directed_hamilton_cycle, directed_hamilton_path,
    directed_hamilton_cycle_obstacle, directed_hamilton_path_obstacle,
    directed_hamilton_cycle_starts, directed_hamilton_path_starts,
)
from graph_traversals import (
    MAX_SEARCH_STEPS, HAMILTON_CYCLE_FOUND, HAMILTON_CYCLE_NONE, HAMILTON_PATH_FOUND, HAMILTON_PATH_NONE,
    SearchLimitReached, edge_subgraph, odd_degree_vertices, euler_obstacle, listed,
    hamilton_cycle, hamilton_path, hamilton_cycle_obstacle, hamilton_path_obstacle,
    hamilton_cycle_starts, hamilton_path_starts,
)
from step_frames import (
    Recorder, walkthrough, label, in_label_order, edge_id, edge_text, route_text, route_edges,
)


EULER_LEGEND = [
    ["current", "The node you are at and the edge being looked at"],
    ["path", "Edges used so far, numbered in order"],
    ["visited", "Nodes the route has passed through"],
    ["skipped", "Dashed: would cut off the unused edges, left for later"],
    ["rejected", "Why there is no route"],
]

HAMILTON_LEGEND = [
    ["current", "The end of the route so far"],
    ["path", "The route so far; badges give each node's place in it"],
    ["rejected", "A dead end, or why there is no route"],
]


def degree_badges(graph):
    if has_directed_edges(graph):
        digraph = arcs(graph)
        return {vertex: f"in {digraph.in_degree(vertex)} out {digraph.out_degree(vertex)}" for vertex in digraph}
    return {vertex: f"deg {degree}" for vertex, degree in graph.degree}


def obstacle_walkthrough(title, graph, legend, reason, vertices):
    """One frame that points out why the route can't exist, with every node's degree above it."""
    recorder = Recorder()
    recorder.add(0, "No route", reason, {vertex: "rejected" for vertex in vertices}, values=degree_badges(graph), final=True)
    return walkthrough(title, recorder, legend=legend)


# Euler (Fleury's Algorithm)

def euler_start(graph, odd):
    """A trail with odd-degree nodes starts at one of them; otherwise any node with edges will do."""
    candidates = odd or [vertex for vertex, degree in graph.degree if degree > 0]
    return in_label_order(graph, candidates)[0]


def cuts_off(remaining, a, b):
    """Whether, after taking the edge a → b, some unused edges could no longer be reached from b
    (for an undirected graph, whether a–b is a bridge with edges left on both sides)."""
    remaining.remove_edge(a, b)
    reached = [vertex for vertex in remaining if remaining.degree(vertex) > 0] + [b]
    rest = remaining.subgraph(reached)
    connected = nx.is_weakly_connected(rest) if rest.is_directed() else nx.is_connected(rest)
    remaining.add_edge(a, b)
    return not connected


def euler_start_text(graph, odd, start, closed):
    if closed:
        return f"Every node has even degree, so the circuit can start anywhere: {label(graph, start)}. Badges count each node's unused edges."
    if odd:
        return (f"{listed(odd, partial(label, graph))} have odd degree, so the trail runs from one to the other. "
                f"Start at {label(graph, start)}. Badges count each node's unused edges.")
    return f"Every node has even degree, so the trail can start anywhere: {label(graph, start)}. Badges count each node's unused edges."


def directed_start_text(start_name, closed):
    route = "circuit" if closed else "trail"
    balance = "every node is left as often as it is entered" if closed else "every node but the two ends is left as often as it is entered"
    return (f"Two-way edges get the direction that makes {balance}; the {route} then follows the directions. "
            f"Start at {start_name}. Badges count the unused edges leaving each node.")


class EulerWalk:
    """Fleury's algorithm, recording each choice. graph is the undirected graph, or a DiGraph of the
    edges pointing the way the route uses them; each edge has its id."""

    def __init__(self, graph, start):
        self.graph = graph
        self.directed = graph.is_directed()
        self.remaining = nx.DiGraph(list(graph.edges())) if self.directed else nx.Graph(edge_subgraph(graph).edges)
        self.total = self.remaining.number_of_edges()
        self.route = [start]
        self.used = []
        self.recorder = Recorder()

    def frame(self, step, title, text, current_edge=None, edge_role="current", final=False):
        nodes = {vertex: "visited" for vertex in self.route}
        edges = {edge: "path" for edge in self.used}
        edge_labels = {edge: f"#{number}" for number, edge in enumerate(self.used, 1)}

        if not final:
            nodes[self.route[-1]] = "current"
        if current_edge:
            edges[current_edge] = edge_role

        if self.directed:
            values = {vertex: f"{self.remaining.out_degree(vertex)} out" for vertex in self.remaining}
        else:
            values = {vertex: f"{self.remaining.degree[vertex]} left" for vertex in self.remaining}
        status = f"Edges {len(self.used)}/{self.total}"
        self.recorder.add(step, title, text, nodes, edges, values, edge_labels, status=status, final=final)

    def choose_edge(self, step, vertex):
        """The first neighbor (in label order) whose edge doesn't cut off the unused edges, or the only one left."""
        neighbors = in_label_order(self.graph, self.remaining[vertex])
        unused = "unused edge leaving" if self.directed else "unused edge at"

        if len(neighbors) == 1:
            return neighbors[0], f"It is the only {unused} {label(self.graph, vertex)}."

        for neighbor in neighbors:
            if not cuts_off(self.remaining, vertex, neighbor):
                return neighbor, "The unused edges can all still be reached afterwards." if self.directed else "It is not a bridge, so the unused edges stay connected."

            name = edge_text(self.graph, vertex, neighbor)
            why = ("after taking it, the route could not get back to all the unused edges" if self.directed else
                   "it is a bridge: taking it now would cut the unused edges in two, and the route could not come back")
            self.frame(step, f"Skip {name}", f"{name}: {why}. Leave it for later.", edge_id(self.graph, vertex, neighbor), "skipped")

        raise RuntimeError("Fleury's algorithm found no edge to take.")

    def run(self):
        for step in range(1, self.total + 1):
            vertex = self.route[-1]
            neighbor, why = self.choose_edge(step, vertex)
            edge = edge_id(self.graph, vertex, neighbor)
            name = edge_text(self.graph, vertex, neighbor)

            self.frame(step, f"Take {name}", f"From {label(self.graph, vertex)}, take {name}. {why}", edge)
            self.remaining.remove_edge(vertex, neighbor)
            self.used.append(edge)
            self.route.append(neighbor)


def directed_euler_steps(graph, closed, title):
    result = euler_orientation(graph, partial(label, graph), closed)

    if "obstacle" in result:
        return obstacle_walkthrough(title, graph, EULER_LEGEND, result["obstacle"]["reason"], result["vertices"])

    pointed = nx.DiGraph(result["oriented"])
    start = result["start"] if result["start"] is not None else in_label_order(graph, [v for v in pointed if pointed.out_degree(v) > 0])[0]
    walk = EulerWalk(pointed, start)
    walk.frame(0, f"Start at {label(graph, start)}", directed_start_text(label(graph, start), closed))
    return finish_euler(walk, title, graph)


def finish_euler(walk, title, graph):
    walk.run()
    ending = "ending where it started" if walk.route[0] == walk.route[-1] else f"running from {label(graph, walk.route[0])} to {label(graph, walk.route[-1])}"
    walk.frame(walk.total, f"{title} found", f"Every edge is used once, {ending}: {route_text(graph, walk.route)}.", final=True)
    return walkthrough(title, walk.recorder, endpoints=[walk.route[0]], legend=EULER_LEGEND)


def euler_steps(graph, closed):
    title = "Euler circuit" if closed else "Euler trail"

    if has_directed_edges(graph):
        return directed_euler_steps(graph, closed, title)

    labels = partial(label, graph)
    obstacle = euler_obstacle(graph)

    if obstacle:
        return obstacle_walkthrough(title, graph, EULER_LEGEND, obstacle["reason"], [])

    odd = odd_degree_vertices(graph)
    if (closed and odd) or len(odd) > 2:
        need = "every node needs even degree" if closed else "at most 2 nodes may have odd degree"
        reason = f"{listed(odd, labels)} {'has' if len(odd) == 1 else 'have'} odd degree, but {need}."
        return obstacle_walkthrough(title, graph, EULER_LEGEND, reason, odd)

    walk = EulerWalk(graph, euler_start(graph, odd))
    walk.frame(0, f"Start at {label(graph, walk.route[0])}", euler_start_text(graph, odd, walk.route[0], closed))
    return finish_euler(walk, title, graph)


# Hamilton (Backtracking)

class HamiltonSearch:
    """The Routes tab's backtracking search, recording each move. A step is one try along a branch,
    ending at a dead end or the finished route."""

    def __init__(self, graph, closed):
        self.graph = graph
        self.closed = closed
        self.neighbors = {vertex: set(graph[vertex]) for vertex in graph}
        self.route = []
        self.visited = set()
        self.step = 1
        self.backed_up = False
        self.moves = 0
        self.recorder = Recorder()

    def name(self, vertex):
        return label(self.graph, vertex)

    def frame(self, title, text, rejected=None, closing=False, final=False):
        nodes = {vertex: "path" for vertex in self.route}
        edges = {edge: "path" for edge in route_edges(self.graph, self.route)}

        if self.route and not final:
            nodes[self.route[-1]] = "current"
        if rejected is not None:
            nodes[rejected] = "rejected"
        if closing:
            edges[edge_id(self.graph, self.route[-1], self.route[0])] = "path"

        values = {vertex: f"#{place}" for place, vertex in enumerate(self.route, 1)}
        status = f"Visited {len(self.route)}/{len(self.neighbors)}"
        self.recorder.add(self.step, title, text, nodes, edges, values, status=status, final=final)

    def count_move(self):
        self.moves += 1
        if self.moves > MAX_SEARCH_STEPS:
            raise SearchLimitReached

    def is_complete(self):
        if len(self.route) < len(self.neighbors):
            return False
        return not self.closed or self.route[0] in self.neighbors[self.route[-1]]

    def dead_end(self):
        end = self.route[-1]

        if len(self.route) == len(self.neighbors):
            self.frame(f"Dead end at {self.name(end)}",
                       f"Every node is visited, but {self.name(end)} is not joined to {self.name(self.route[0])}, so the cycle can't close.", end)
        else:
            left = len(self.neighbors) - len(self.route)
            self.frame(f"Dead end at {self.name(end)}",
                       f"{self.name(end)} has no unvisited neighbors, but {left} {'node is' if left == 1 else 'nodes are'} still unvisited.", end)

    def move_to(self, vertex, candidates):
        if self.backed_up:
            self.step += 1
            self.backed_up = False

        previous = self.route[-1]
        self.route.append(vertex)
        self.visited.add(vertex)

        if len(candidates) == 1:
            why = "its only unvisited neighbor"
        else:
            left = len(self.neighbors[vertex] - self.visited)
            why = f"of its unvisited neighbors, the one with the fewest unvisited neighbors of its own ({left})"
        self.frame(f"Go to {self.name(vertex)}", f"From {self.name(previous)}, go to {self.name(vertex)}: {why}.")

    def back_up(self):
        removed = self.route.pop()
        self.visited.remove(removed)
        self.backed_up = True
        self.frame(f"Back up to {self.name(self.route[-1])}",
                   f"No route continues through {self.name(removed)} from here, so remove it and try {self.name(self.route[-1])}'s next choice.")

    def extend(self):
        self.count_move()

        if self.is_complete():
            return True

        end = self.route[-1]
        candidates = sorted(self.neighbors[end] - self.visited, key=lambda vertex: len(self.neighbors[vertex] - self.visited))

        if not candidates:
            self.dead_end()
            return False

        for vertex in candidates:
            self.move_to(vertex, candidates)

            if self.extend():
                return True

            self.back_up()

        return False

    def run(self, starts, start_reason):
        for number, start in enumerate(starts):
            if number > 0:
                self.step += 1
            self.route, self.visited, self.backed_up = [start], {start}, False

            reason = start_reason if number == 0 else f"No route starts at {self.name(starts[number - 1])}, so try {self.name(start)}."
            self.frame(f"Start at {self.name(start)}", reason)

            if self.extend():
                return True

        self.route = []
        return False


def directed_hamilton_start_reason(digraph, start, closed):
    name = label(digraph, start)
    badges = "Routes follow edge directions; badges give each node's place in the route."
    if closed:
        return f"A cycle passes through every node, so start at {name}, which has the fewest edges out ({digraph.out_degree(start)}). {badges}"
    if digraph.in_degree(start) == 0:
        return f"No edge leads into {name}, so the path must start there. {badges}"
    return f"Try starting at {name}, which has the fewest edges out ({digraph.out_degree(start)}). {badges}"


def hamilton_start_reason(graph, start, closed):
    if graph.is_directed():
        return directed_hamilton_start_reason(graph, start, closed)

    name = label(graph, start)
    if closed:
        return f"A cycle passes through every node, so start at {name}, which has the fewest edges ({graph.degree[start]}). Badges give each node's place in the route."
    if graph.degree[start] == 1:
        return f"{name} has degree 1, so it must be an end of the path: start there. Badges give each node's place in the route."
    return f"Try starting at {name}, which has the fewest edges ({graph.degree[start]}). Badges give each node's place in the route."


def hamilton_finish(search, title, closed, found_reason, none_reason):
    graph = search.graph

    if not search.route:
        search.frame("No route", none_reason, final=True)
        return

    route = search.route + [search.route[0]] if closed else search.route
    search.frame(f"{title} found", f"{found_reason} {route_text(graph, route)}.", closing=closed, final=True)


# The checks, starts and verdict for each kind of route, undirected or following directions.
HAMILTON_PARTS = {
    (False, True): (hamilton_cycle_obstacle, hamilton_cycle_starts, hamilton_cycle),
    (False, False): (hamilton_path_obstacle, hamilton_path_starts, hamilton_path),
    (True, True): (directed_hamilton_cycle_obstacle, directed_hamilton_cycle_starts, directed_hamilton_cycle),
    (True, False): (directed_hamilton_path_obstacle, directed_hamilton_path_starts, directed_hamilton_path),
}


def hamilton_steps(graph, closed):
    title = "Hamilton cycle" if closed else "Hamilton path"
    directed = has_directed_edges(graph)
    obstacle_check, starts_for, verdict_for = HAMILTON_PARTS[directed, closed]
    obstacle = obstacle_check(graph, partial(label, graph))

    if obstacle:
        result, vertices = obstacle
        return obstacle_walkthrough(title, graph, HAMILTON_LEGEND, result["reason"], vertices)

    starts = starts_for(graph)
    search_graph = arcs(graph) if directed else graph
    found_reason, none_reason = (HAMILTON_CYCLE_FOUND, HAMILTON_CYCLE_NONE) if closed else (HAMILTON_PATH_FOUND, HAMILTON_PATH_NONE)
    search = HamiltonSearch(search_graph, closed)

    try:
        search.run(starts, hamilton_start_reason(search_graph, starts[0], closed))
        hamilton_finish(search, title, closed, found_reason, none_reason)
    except SearchLimitReached:
        verdict = verdict_for(graph, partial(label, graph))
        search.frame("Search stopped", verdict["reason"], final=True)

    return walkthrough(title, search.recorder, endpoints=starts[:1], legend=HAMILTON_LEGEND)


def euler_trail_steps(graph, start=None):
    return euler_steps(graph, closed=False)


def euler_circuit_steps(graph, start=None):
    return euler_steps(graph, closed=True)


def hamilton_path_steps(graph, start=None):
    return hamilton_steps(graph, closed=False)


def hamilton_cycle_steps(graph, start=None):
    return hamilton_steps(graph, closed=True)
