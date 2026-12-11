# Chat Gallery

A panel for [Tinkr](https://github.com/mccrosno/tinkr) that collects every picture and HTML preview Claude showed in the chat, and every picture you sent, so you can find one again without scrolling.

## Using it

Open the **Chat Gallery** panel, or press **Ctrl+Alt+G** to show or hide it. Each item is a thumbnail. The tabs at the top filter the list: All, From Claude and From me (the choice is remembered). Click one to see it full size: pictures open in Tinkr's picture viewer, and HTML previews open in a large viewer of their own.

The command **Chat Gallery: open the latest item** opens the newest one.

## How it works

Tinkr's plugin API doesn't hand a plugin the conversation, so the plugin watches the chat as it is drawn (`api.ui.watch` on `chat.message` and `chat.artifact`) and keeps its own copy of each picture. The copies are held in memory only, so the list starts empty each time Tinkr starts and only has what appeared while the plugin was on. It asks for the `ui` permission and nothing else.

Tinkr has since added galleries of its own: cards shown in a row page together in the viewer, and a chat project can have a Gallery of files you chose. This plugin is still useful for a flat list of everything from one session.

Needs Tinkr 0.4.0 or newer.
