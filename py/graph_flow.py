"""Maximum flow, worked out step by step for the Flow tab.

The browser sends the graph JSON (edges with id, source, target, directed, flow, capacity) and the
ids of the source and sink. The search is the labeling method (Ford-Fulkerson, with vertices
scanned in the order they were labeled, so each augmenting path is a shortest one: Edmonds-Karp):

- Each step labels vertices outward from the source. A vertex's label (v+, d) means it can get d
  more units from v along an edge; (v−, d) means d units of flow into v can be cancelled.
- When the sink is labeled, the flow is increased by its d along the labels back to the source.
- When the sink cannot be labeled, the flow is maximum and the labeled vertices give a minimum cut.

A blank capacity has no limit and a blank flow is 0. A directed edge carries flow from its source
to its target. An undirected edge carries flow either way: its flow is kept as a signed amount in
its stored source-to-target direction. The search starts from the flows given on directed edges
when they form a valid flow, otherwise from zero.

The result is a walkthrough for the canvas (see py/step_frames.py) with "source", "sink", "start",
"max_flow", "complete", "paths": [{"path", "amount"}], "cut": [edge name] and "notes": [str], or
{"error": str}. In its frames, the vertex being scanned and the edge being checked are "current",
labeled vertices and the edges that labeled them "visited", the augmenting path "path" and the
minimum cut "rejected"; edges that can't be used are "skipped". Each edge's label is its
(flow, capacity) at that substep, and undirected edges get an arrow the way their flow goes.
"""

import json
import math

from step_frames import Recorder, walkthrough


DECIMALS = 4
TOLERANCE = 1e-9
MAX_STEPS = 200


# Numbers

def formatted(number):
    if math.isinf(number):
        return "∞"

    rounded = round(number, DECIMALS)
    return str(int(rounded)) if rounded == int(rounded) else str(rounded)


# Network

def build_network(graph_data):
    """Nodes by id and one entry per edge, with capacity (math.inf when blank) and signed flow."""
    labels = {node["id"]: node["label"] for node in graph_data["nodes"]}
    edges = []

    for edge in graph_data["edges"]:
        capacity = math.inf if edge.get("capacity") is None else edge["capacity"]

        if capacity < 0:
            raise ValueError(f"Edge {edge_name(labels, edge)} has a negative capacity.")

        edges.append({
            "id": edge["id"],
            "tail": edge["source"],
            "head": edge["target"],
            "name": edge["name"],
            "directed": bool(edge.get("directed")),
            "capacity": capacity,
            "given_flow": edge.get("flow"),
            "flow": 0.0,
        })

    return labels, edges


def edge_name(labels, edge):
    tail = edge.get("tail", edge.get("source"))
    head = edge.get("head", edge.get("target"))
    arrow = "→" if edge.get("directed") else "–"
    return edge.get("name") or f"{labels[tail]}{arrow}{labels[head]}"


def incident_edges(edges):
    incident = {}

    for edge in edges:
        incident.setdefault(edge["tail"], []).append(edge)
        incident.setdefault(edge["head"], []).append(edge)

    return incident


# How much more can move from vertex start across the edge: forward along the edge's direction
# up to its capacity, backward by cancelling flow (or, on an undirected edge, up to its capacity the other way).
def residual(edge, start):
    if start == edge["tail"]:
        return edge["capacity"] - edge["flow"]

    lowest = -edge["capacity"] if not edge["directed"] else 0
    return edge["flow"] - lowest


def other_end(edge, vertex):
    return edge["head"] if vertex == edge["tail"] else edge["tail"]


# Moving against a directed edge cancels flow, so its label gets a minus sign.
def is_backward(edge, start):
    return edge["directed"] and start == edge["head"]


# Starting Flow

def net_outflows(edges):
    outflow = {}

    for edge in edges:
        outflow[edge["tail"]] = outflow.get(edge["tail"], 0) + edge["flow"]
        outflow[edge["head"]] = outflow.get(edge["head"], 0) - edge["flow"]

    return outflow


def starting_flow_problem(labels, edges, source, sink):
    """Why the given flows are not a valid flow, or None when they are."""
    for edge in edges:
        if edge["flow"] < -TOLERANCE or edge["flow"] > edge["capacity"] + TOLERANCE:
            return f"the flow on {edge_name(labels, edge)} is not between 0 and its capacity"

    for vertex, outflow in net_outflows(edges).items():
        if vertex not in (source, sink) and abs(outflow) > TOLERANCE:
            return f"flow in and out of {labels[vertex]} is not equal"

    return None


def set_starting_flow(labels, edges, source, sink, notes):
    for edge in edges:
        if edge["directed"] and edge["given_flow"] is not None:
            edge["flow"] = float(edge["given_flow"])

    if any(edge["given_flow"] for edge in edges if not edge["directed"]):
        notes.append("Flows on undirected edges start at 0, since their direction is not set.")

    problem = starting_flow_problem(labels, edges, source, sink)

    if problem:
        notes.append(f"The search starts from zero flow, since {problem}.")
        for edge in edges:
            edge["flow"] = 0.0
    elif any(edge["flow"] for edge in edges):
        notes.append("The search starts from the flows given on the edges.")


def flow_value(edges, source):
    return net_outflows(edges).get(source, 0)


# Frames

LEGEND = [
    ["current", "The vertex being scanned and the edge being checked"],
    ["visited", "Labeled vertices and the edges that labeled them"],
    ["path", "The augmenting path"],
    ["rejected", "The minimum cut"],
    ["skipped", "Dashed: an edge that can't be used"],
]


def flow_label(edge):
    capacity = "_" if math.isinf(edge["capacity"]) else formatted(edge["capacity"])
    return f"({formatted(abs(edge['flow']))}, {capacity})"


def flow_arrows(edges):
    """Undirected edges point the way their flow goes."""
    return {
        edge["id"]: "forward" if edge["flow"] > 0 else "backward"
        for edge in edges
        if not edge["directed"] and abs(edge["flow"]) > TOLERANCE
    }


class FlowRecorder:
    """Records frames with each edge's current (flow, capacity) and the total flow."""

    def __init__(self, edges):
        self.edges = edges
        self.recorder = Recorder(max_frames=None)

    @property
    def frames(self):
        return self.recorder.frames

    def add(self, step, title, text, source, nodes=None, edge_roles=None, values=None):
        self.recorder.add(
            step, title, text, nodes, edge_roles, values,
            edge_labels={edge["id"]: flow_label(edge) for edge in self.edges},
            arrows=flow_arrows(self.edges),
            status=f"Flow {formatted(flow_value(self.edges, source))}",
        )


def label_text(labels, label):
    previous, edge, amount, backward = label

    if previous is None:
        return f"(–, {formatted(amount)})"

    return f"({labels[previous]}{'−' if backward else '+'}, {formatted(amount)})"


def shown_labels(labels, vertex_labels):
    return {vertex: label_text(labels, label) for vertex, label in vertex_labels.items()}


# Labeling

def path_to(vertex_labels, sink):
    """Edges and vertices from the source to the sink, following the labels back."""
    vertices, path_edges = [sink], []

    while vertex_labels[vertices[-1]][0] is not None:
        previous, edge, _, _ = vertex_labels[vertices[-1]]
        path_edges.append(edge)
        vertices.append(previous)

    return vertices[::-1], path_edges[::-1]


def neighbors_in_order(labels, incident, vertex):
    return sorted(incident.get(vertex, []), key=lambda edge: labels[other_end(edge, vertex)])


def examine_edge(context, step, vertex, edge, vertex_labels, roles):
    """Labels the far end of one edge if flow can move across it; records the substep."""
    labels, recorder, source = context["labels"], context["recorder"], context["source"]
    target = other_end(edge, vertex)
    room = residual(edge, vertex)
    name = edge_name(labels, edge)
    nodes = {**roles["nodes"], vertex: "current"}

    if room <= TOLERANCE:
        reason = "it has no flow to cancel" if is_backward(edge, vertex) else "it is full"
        recorder.add(step, f"Skip {name}", f"{labels[target]} can't be labeled from {labels[vertex]} along {name}: {reason}.",
                     source, nodes, {**roles["edges"], edge["id"]: "skipped"}, shown_labels(labels, vertex_labels))
        return False

    amount = min(vertex_labels[vertex][2], room)
    vertex_labels[target] = (vertex, edge, amount, is_backward(edge, vertex))
    roles["nodes"][target] = "visited"
    roles["edges"][edge["id"]] = "visited"

    how = f"cancel up to {formatted(room)} of its flow" if is_backward(edge, vertex) else f"{formatted(room)} more fits"
    recorder.add(step, f"Label {labels[target]}",
                 f"Along {name}, {how}, so {labels[target]} gets {label_text(labels, vertex_labels[target])}: "
                 f"the smaller of {formatted(vertex_labels[vertex][2])} and {formatted(room)}.",
                 source, {**roles["nodes"], vertex: "current"}, {**roles["edges"], edge["id"]: "current"},
                 shown_labels(labels, vertex_labels))
    return True


def label_vertices(context, step):
    """One round of labeling from the source; returns the labels (the sink is labeled if a path exists)."""
    labels, recorder, source, sink = context["labels"], context["recorder"], context["source"], context["sink"]
    vertex_labels = {source: (None, None, math.inf, False)}
    roles = {"nodes": {source: "visited"}, "edges": {}}
    queue = [source]

    recorder.add(step, "Start labeling", f"Label the source {labels[source]} with (–, ∞): it can send any amount.",
                 source, roles["nodes"], roles["edges"], shown_labels(labels, vertex_labels))

    while queue and sink not in vertex_labels:
        vertex = queue.pop(0)
        recorder.add(step, f"Scan {labels[vertex]}", f"Look at the edges of {labels[vertex]} to vertices that are not labeled yet.",
                     source, {**roles["nodes"], vertex: "current"}, roles["edges"], shown_labels(labels, vertex_labels))

        for edge in neighbors_in_order(labels, context["incident"], vertex):
            if other_end(edge, vertex) in vertex_labels:
                continue

            if examine_edge(context, step, vertex, edge, vertex_labels, roles):
                queue.append(other_end(edge, vertex))

                if sink in vertex_labels:
                    break

    return vertex_labels, roles


# Augmenting

def augment(path_edges, path_vertices, amount):
    for edge, start in zip(path_edges, path_vertices):
        edge["flow"] += amount if start == edge["tail"] else -amount


def record_path(context, step, vertex_labels, amount):
    labels, recorder, source = context["labels"], context["recorder"], context["source"]
    path_vertices, path_edges = path_to(vertex_labels, context["sink"])
    route = " → ".join(labels[vertex] for vertex in path_vertices)
    nodes = {vertex: "path" for vertex in path_vertices}
    edge_roles = {edge["id"]: "path" for edge in path_edges}
    values = shown_labels(labels, vertex_labels)

    recorder.add(step, "Augmenting path found",
                 f"The sink {labels[context['sink']]} is labeled. Following the labels back gives {route}, which can carry {formatted(amount)} more.",
                 source, nodes, edge_roles, values)

    augment(path_edges, path_vertices, amount)

    recorder.add(step, f"Increase the flow by {formatted(amount)}",
                 f"Add {formatted(amount)} along forward edges and cancel {formatted(amount)} on backward ones. "
                 f"The flow is now {formatted(flow_value(context['edges'], source))}. The labels are erased for the next step.",
                 source, nodes, edge_roles)

    return {"path": route, "amount": formatted(amount)}


# Minimum Cut

def cut_edges(edges, reachable):
    """Edges from the labeled side to the rest; directed edges only count in their own direction."""
    return [
        edge for edge in edges
        if (edge["tail"] in reachable) != (edge["head"] in reachable)
        and (not edge["directed"] or edge["tail"] in reachable)
    ]


def record_finish(context, step, vertex_labels, roles):
    labels, recorder, source, edges = context["labels"], context["recorder"], context["source"], context["edges"]
    cut = cut_edges(edges, vertex_labels)
    total = flow_value(edges, source)
    names = ", ".join(edge_name(labels, edge) for edge in cut) or "none"
    edge_roles = {edge["id"]: "rejected" for edge in cut}

    recorder.add(step, "No augmenting path",
                 f"The sink {labels[context['sink']]} can't be labeled, so the flow of {formatted(total)} is maximum.",
                 source, roles["nodes"], roles["edges"], shown_labels(labels, vertex_labels))

    recorder.add(step, f"Maximum flow: {formatted(total)}",
                 f"The labeled vertices and the rest are split by the minimum cut ({names}). "
                 f"Its capacity is {formatted(total)}, equal to the maximum flow.",
                 source, roles["nodes"], edge_roles)

    return [edge_name(labels, edge) for edge in cut]


# Search

def unlimited_path(context, step, vertex_labels):
    labels = context["labels"]
    path_vertices, path_edges = path_to(vertex_labels, context["sink"])
    route = " → ".join(labels[vertex] for vertex in path_vertices)
    text = f"The path {route} has no capacity limit, so the flow can be made as large as you like."

    context["recorder"].add(step, "No limit", text, context["source"],
                            {vertex: "path" for vertex in path_vertices}, {edge["id"]: "path" for edge in path_edges},
                            shown_labels(labels, vertex_labels))
    return {"text": text, "unbounded": True}


# Returns (augmenting paths, minimum cut, problem); problem is None when the search finished normally.
def run_search(context):
    paths = []

    for step in range(1, MAX_STEPS + 1):
        vertex_labels, roles = label_vertices(context, step)

        if context["sink"] not in vertex_labels:
            return paths, record_finish(context, step, vertex_labels, roles), None

        amount = vertex_labels[context["sink"]][2]

        if math.isinf(amount):
            return paths, [], unlimited_path(context, step, vertex_labels)

        paths.append(record_path(context, step, vertex_labels, amount))

    return paths, [], {"text": f"Stopped after {MAX_STEPS} steps.", "unbounded": False}


def max_flow_steps(graph_json, source, sink):
    """Returns the step-by-step maximum flow from source to sink (node ids) as JSON."""
    try:
        labels, edges = build_network(json.loads(graph_json))
    except ValueError as error:
        return json.dumps({"error": str(error)})

    if source == sink:
        return json.dumps({"error": "Pick a sink that is different from the source."})

    notes = []
    set_starting_flow(labels, edges, source, sink, notes)

    recorder = FlowRecorder(edges)
    context = {
        "labels": labels, "edges": edges, "incident": incident_edges(edges),
        "source": source, "sink": sink, "recorder": recorder,
    }

    start = formatted(flow_value(edges, source))
    recorder.add(0, "Starting flow", f"The flow from {labels[source]} to {labels[sink]} starts at {start}.", source)

    paths, cut, problem = run_search(context)

    if problem:
        notes.append(problem["text"])

    unbounded = problem is not None and problem["unbounded"]

    return json.dumps({
        **walkthrough("Maximum flow", recorder.recorder, endpoints=[source, sink], legend=LEGEND),
        "source": source,
        "sink": sink,
        "start": start,
        "max_flow": "∞" if unbounded else formatted(flow_value(edges, source)),
        "complete": problem is None,
        "paths": paths,
        "cut": cut,
        "notes": notes,
    })
