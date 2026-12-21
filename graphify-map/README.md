# Graphify Map

A panel for [Tinkr](https://github.com/mccrosno/tinkr) that draws a map of your code and answers one question: **what could break if I change this file?**

It doesn't parse any code itself. Graphify does that and writes `graphify-out/graph.json` into your project; this panel reads that file and draws it as a graph you can click through.

## Using it

Open the **Code map** panel, or run the command "Code map: open". Everything below can be switched on or off from the panel's toolbar.

- **Impact:** select a circle to light up everything that depends on it, in tiers by how many steps away it is, with a short verdict (contained, moderate or wide). Switch between what it affects, what it uses, or both. "Copy report" puts the result on the clipboard as text, for a pull request or a message.
- **Branch:** marks the files changed on your branch compared with a base branch, and everything they reach.
- **Hotspots:** shades files by how often git has changed them.
- **Issues:** points out circular dependencies and files nothing refers to.
- **Guessed links:** shows or hides the links graphify was less sure about.
- **Link kinds:** filter by the kind of link, such as calls, imports or inherits.
- **Grouping:** by folder (Layer), by how graphify clustered the files (Cluster), or by C# namespace.
- **Files or Layers:** every file as a circle, or one circle per layer. Small projects open in Files, bigger ones are easier to read in Layers.

The **Update graph** button runs `graphify update .` in the open folder. That only reads code and doesn't call a model.

## Settings

- **Graph file:** where graphify wrote its graph, relative to the open folder. Default `graphify-out/graph.json`.
- **Compare with:** the branch or commit the Branch overlay compares against. Leave it empty to try `origin/main`, `main`, `master` and `release` in that order.

## Permissions

It reads files in the open folder, runs `git` for the branch and history overlays, runs `graphify` for the update button, and offers Claude two tools: one to drive the panel and one to report a file's blast radius.

## Notes

Graphify's own cluster names come from a random member and are often not very meaningful, so Layer grouping is usually the useful one. On a large project the Files view becomes a dense knot; use Layers there.
