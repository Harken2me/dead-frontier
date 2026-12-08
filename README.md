# The Dead Frontier

A first-person voxel survival game that runs in the browser. Play it at the GitHub Pages link for this repository.

## Playing with friends
1. Load one of your worlds, open the menu (Esc or the ☰ button) and choose **Multiplayer → Host this world**.
2. Send your friends the 6-character invite code.
3. They open the game, press **Play**, type the code under **Join a friend** and press Join. You let them in.

Up to 4 players. The host's world is the real one and saves on the host's device, including what friends build.
Friends' survivors and gear are kept in the host's save for next time.
Infected and animals aren't shared yet: each player sees their own.

Connections use PeerJS (free public connection service). Most connections work; some strict networks can block them.

Code layout: see CODE_MAP.md.
