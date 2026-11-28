"""Searches behind the Metrics tab, worked out step by step for the canvas (see py/step_frames.py).

- Connected components: a breadth-first search from each node not reached yet.
- Bipartite check: a breadth-first search that puts neighbors on opposite sides (A and B); an edge
  inside one side closes an odd cycle, which is shown.
- Shortest paths: Dijkstra's algorithm from a start node, with edge values as distances (blank = 1).

With directed edges, shortest paths follow them (along arcs(graph)); components and the bipartite
check are about the graph without directions, and their titles say so.
"""

import math

from graph_model import arcs, has_directed_edges
from step_frames import Recorder, walkthrough, label, in_label_order, edge_id, edge_text


DECIMALS = 4

COMPONENTS_LEGEND = [
    ["current", "The node being scanned and the edge being followed"],
    ["path", "The component being explored"],
    ["visited", "Components already found; badges give each node's component"],
]

TWO_COLORING_LEGEND = [
    ["current", "The node being scanned and the edge being checked"],
    ["visited", "Side A"],
    ["path", "Side B"],
    ["rejected", "An odd cycle: the graph is not bipartite"],
]

SHORTEST_PATHS_LEGEND = [
    ["current", "The node being settled and the edge being checked"],
    ["visited", "Settled: its distance is final"],
    ["path", "The shortest way found so far to each node"],
    ["skipped", "Dashed: no shorter way"],
]


def formatted(number):
    if math.isinf(number):
        return "∞"

    rounded = round(number, DECIMALS)
    return str(int(rounded)) if rounded == int(rounded) else str(rounded)


def neighbors_in_order(graph, vertex):
    return in_label_order(graph, graph[vertex])


# Connected Components

class ComponentSearch:

    def __init__(self, graph):
        self.graph = graph
        self.component_of = {}
        self.tree_edges = []
        self.recorder = Recorder()

    def frame(self, number, title, text, scanning=None, current_edge=None, final=False):
        nodes = {vertex: "path" if component == number else "visited" for vertex, component in self.component_of.items()}
        edges = {edge: "path" if self.component_of[vertex] == number else "visited" for edge, vertex in self.tree_edges}

        if scanning is not None:
            nodes[scanning] = "current"
        if current_edge:
            edges[current_edge] = "current"

        values = {vertex: f"C{component}" for vertex, component in self.component_of.items()}
        status = f"Reached {len(self.component_of)}/{self.graph.number_of_nodes()}"
        self.recorder.add(number, title, text, nodes, edges, values, status=status, final=final)

    def explore(self, number, start):
        self.component_of[start] = number
        queue = [start]
        self.frame(number, f"Start component {number} at {label(self.graph, start)}",
                   f"{label(self.graph, start)} is not reached yet, so it starts component {number}. Search outward from it, nearest nodes first.")

        while queue:
            vertex = queue.pop(0)
            self.frame(number, f"Scan {label(self.graph, vertex)}", f"Follow the edges of {label(self.graph, vertex)} to nodes not reached yet.", vertex)

            for neighbor in neighbors_in_order(self.graph, vertex):
                if neighbor in self.component_of:
                    continue

                edge = edge_id(self.graph, vertex, neighbor)
                self.component_of[neighbor] = number
                self.tree_edges.append((edge, neighbor))
                queue.append(neighbor)
                self.frame(number, f"Reach {label(self.graph, neighbor)}",
                           f"Along {edge_text(self.graph, vertex, neighbor)}, reach {label(self.graph, neighbor)}: it is in component {number}.",
                           vertex, edge)

        members = [label(self.graph, vertex) for vertex, component in self.component_of.items() if component == number]
        self.frame(number, f"Component {number} done", f"Nothing more can be reached. Component {number}: {', '.join(members)}.")

    def run(self):
        number = 0

        for vertex in in_label_order(self.graph, self.graph):
            if vertex not in self.component_of:
                number += 1
                self.explore(number, vertex)

        plural = "component" if number == 1 else "components"
        verdict = "The graph is connected." if number == 1 else "The graph is not connected."
        self.frame(number + 1, f"{number} {plural}", f"Every node is reached. {verdict}", final=True)


def components_steps(graph, start=None):
    search = ComponentSearch(graph)
    search.run()
    title = "Connected components (ignoring directions)" if has_directed_edges(graph) else "Connected components"
    return walkthrough(title, search.recorder, legend=COMPONENTS_LEGEND)


# Bipartite Check (Two-Coloring)

class TwoColoring:

    def __init__(self, graph):
        self.graph = graph
        self.side = {}
        self.parent = {}
        self.checked = {}
        self.step = 0
        self.recorder = Recorder()

    def frame(self, title, text, scanning=None, current_edge=None, cycle=None, final=False):
        nodes = {vertex: "visited" if side == "A" else "path" for vertex, side in self.side.items()}
        edges = dict(self.checked)

        if scanning is not None:
            nodes[scanning] = "current"
        if current_edge:
            edges[current_edge] = "current"
        if cycle:
            nodes.update({vertex: "rejected" for vertex in cycle})
            edges.update({edge_id(self.graph, a, b): "rejected" for a, b in zip(cycle, cycle[1:] + cycle[:1])})

        status = f"Sides set {len(self.side)}/{self.graph.number_of_nodes()}"
        self.recorder.add(self.step, title, text, nodes, edges, dict(self.side), status=status, final=final)

    def ancestors(self, vertex):
        chain = [vertex]
        while self.parent[chain[-1]] is not None:
            chain.append(self.parent[chain[-1]])
        return chain

    def odd_cycle(self, a, b):
        """The cycle through the edge a–b and the search tree back to where their branches meet."""
        from_a, from_b = self.ancestors(a), self.ancestors(b)
        meeting = next(vertex for vertex in from_a if vertex in from_b)
        return from_a[:from_a.index(meeting) + 1] + from_b[:from_b.index(meeting)][::-1]

    def check_edge(self, vertex, neighbor):
        """Gives the neighbor the other side, or returns the odd cycle when it is on the same side."""
        edge = edge_id(self.graph, vertex, neighbor)
        name = edge_text(self.graph, vertex, neighbor)
        other = "B" if self.side[vertex] == "A" else "A"

        if neighbor not in self.side:
            self.side[neighbor] = other
            self.parent[neighbor] = vertex
            self.checked[edge] = "visited" if other == "A" else "path"
            self.frame(f"{label(self.graph, neighbor)} goes on side {other}",
                       f"{label(self.graph, neighbor)} is joined to {label(self.graph, vertex)} (side {self.side[vertex]}) by {name}, so it goes on the other side, {other}.",
                       vertex, edge)
            return None

        if self.side[neighbor] != self.side[vertex]:
            return None

        cycle = self.odd_cycle(vertex, neighbor)
        names = " → ".join(label(self.graph, member) for member in cycle + cycle[:1])
        self.frame(f"Conflict on {name}",
                   f"{label(self.graph, vertex)} and {label(self.graph, neighbor)} are both on side {self.side[vertex]}, but {name} joins them. "
                   f"Together with the search's edges it closes a cycle of odd length {len(cycle)} ({names}), and an odd cycle can't alternate sides.",
                   vertex, edge, cycle, final=True)
        return cycle

    def search_from(self, start):
        self.step += 1
        self.side[start], self.parent[start] = "A", None
        queue = [start]
        self.frame(f"Start at {label(self.graph, start)}",
                   f"Put {label(self.graph, start)} on side A. Every neighbor must go on the other side.", start)

        while queue:
            vertex = queue.pop(0)

            for neighbor in neighbors_in_order(self.graph, vertex):
                if neighbor not in self.side:
                    queue.append(neighbor)
                if self.check_edge(vertex, neighbor):
                    return False

        return True

    def run(self):
        for vertex in in_label_order(self.graph, self.graph):
            if vertex not in self.side and not self.search_from(vertex):
                return

        sides = {name: ", ".join(label(self.graph, vertex) for vertex, side in self.side.items() if side == name) or "none" for name in "AB"}
        self.step += 1
        self.frame("Bipartite", f"No edge joins two nodes on the same side, so the graph is bipartite. A: {sides['A']}. B: {sides['B']}.", final=True)


def two_coloring_steps(graph, start=None):
    coloring = TwoColoring(graph)
    coloring.run()
    title = "Bipartite check (ignoring directions)" if has_directed_edges(graph) else "Bipartite check"
    return walkthrough(title, coloring.recorder, legend=TWO_COLORING_LEGEND)


# Shortest Paths (Dijkstra)

class Dijkstra:

    def __init__(self, graph, start):
        self.graph = graph
        self.start = start
        self.distance = {vertex: math.inf for vertex in graph}
        self.distance[start] = 0
        self.previous = {}
        self.settled = []
        self.recorder = Recorder()

    def length(self, a, b):
        return self.graph.edges[a, b]["weight"]

    def frame(self, step, title, text, settling=None, current_edge=None, edge_role="current", final=False):
        nodes = {vertex: "visited" for vertex in self.settled}
        edges = {edge_id(self.graph, before, vertex): "path" for vertex, before in self.previous.items()}

        if settling is not None:
            nodes[settling] = "current"
        if current_edge:
            edges[current_edge] = edge_role

        values = {vertex: formatted(distance) for vertex, distance in self.distance.items()}
        edge_labels = {edge_id(self.graph, a, b): formatted(self.length(a, b)) for a, b in self.graph.edges}
        status = f"Settled {len(self.settled)}/{self.graph.number_of_nodes()}"
        self.recorder.add(step, title, text, nodes, edges, values, edge_labels, status=status, final=final)

    def closest_unsettled(self):
        unsettled = [vertex for vertex in in_label_order(self.graph, self.graph) if vertex not in self.settled]
        return min(unsettled, key=lambda vertex: self.distance[vertex], default=None)

    def relax(self, step, vertex, neighbor):
        edge = edge_id(self.graph, vertex, neighbor)
        name = edge_text(self.graph, vertex, neighbor)
        through = self.distance[vertex] + self.length(vertex, neighbor)
        sum_text = f"{formatted(self.distance[vertex])} + {formatted(self.length(vertex, neighbor))} = {formatted(through)}"

        if through < self.distance[neighbor]:
            old = formatted(self.distance[neighbor])
            self.distance[neighbor] = through
            self.previous[neighbor] = vertex
            self.frame(step, f"Update {label(self.graph, neighbor)} to {formatted(through)}",
                       f"Through {label(self.graph, vertex)} along {name}: {sum_text}, shorter than {old}.", vertex, edge)
        else:
            self.frame(step, f"Keep {label(self.graph, neighbor)} at {formatted(self.distance[neighbor])}",
                       f"Through {label(self.graph, vertex)} along {name}: {sum_text}, which is not shorter.", vertex, edge, "skipped")

    def run(self):
        step = 0
        self.frame(0, f"Start at {label(self.graph, self.start)}",
                   f"{label(self.graph, self.start)} is 0 from itself; every other node starts at ∞. Badges give the shortest distance found so far.")

        while (vertex := self.closest_unsettled()) is not None and not math.isinf(self.distance[vertex]):
            step += 1
            self.frame(step, f"Settle {label(self.graph, vertex)}",
                       f"{label(self.graph, vertex)} is the closest node not settled yet, so its distance {formatted(self.distance[vertex])} is final. Check its edges to unsettled nodes.",
                       vertex)
            self.settled.append(vertex)

            for neighbor in neighbors_in_order(self.graph, vertex):
                if neighbor not in self.settled:
                    self.relax(step, vertex, neighbor)

        unreached = [label(self.graph, vertex) for vertex in in_label_order(self.graph, self.graph) if vertex not in self.settled]
        text = "Every reachable node is settled. The green edges are the shortest ways from the start."
        if unreached:
            text += f" Unreachable (∞): {', '.join(unreached)}."
        self.frame(step + 1, "Shortest paths found", text, final=True)


def shortest_paths_steps(graph, start=None):
    if any(weight < 0 for _, _, weight in graph.edges(data="weight")):
        raise ValueError("Shortest paths need edge values of 0 or more.")

    start = start if start in graph else in_label_order(graph, graph)[0]
    directed = has_directed_edges(graph)
    search = Dijkstra(arcs(graph) if directed else graph, start)
    search.run()
    title = "Shortest paths (following directions)" if directed else "Shortest paths"
    return walkthrough(title, search.recorder, endpoints=[start], legend=SHORTEST_PATHS_LEGEND)
