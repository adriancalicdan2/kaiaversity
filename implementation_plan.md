# Implementation Plan — 3D KAIA Campus Undercover (Phase 1)

Upgrade the existing KAIAVERSITY Undercover social deduction game into a 3D multiplayer game. This plan preserves all existing game state, Firestore synchronization, WebRTC voice chat, voting, tasks, roles, and room mechanics, while introducing a 3D gameplay layer directly into the existing `/campus/undercover` route.

---

## Codebase Architecture Assessment (Step 1 Findings)

| Question                    | Finding                                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Framework / Version**  | Next.js `16.2.4` (App Router, Turbopack), React `19.2.4`, Tailwind CSS `v4`, TypeScript `5`, Framer Motion `12.38.0`.                                                 |
| **2. 3D Libraries**         | None currently installed. Compatible with `three@^0.186`, `@types/three`, `@react-three/fiber@^9.7`, `@react-three/drei@^10.7` (verified React 19 support).           |
| **3. Undercover Game Flow** | State machine: `LOBBY` $\to$ `REVEAL` $\to$ `PLAYING` $\to$ `MEETING`/`VOTING` $\to$ `EJECTED` $\to$ `PLAYING` (loop) $\to$ `GAME_OVER`. Route: `/campus/undercover`. |
| **4. Player Sync**          | Subcollection `undercover-rooms/{roomCode}/players/{playerId}` monitored via `onSnapshot`. Stores name, role, isAlive, mic, tasks, etc.                               |
| **5. Room Sync**            | Document `undercover-rooms/{roomCode}` monitored via `onSnapshot`. Stores hostId, status, votes, sabotage, task counters, winner.                                     |
| **6. Task Storage**         | `CAMPUS_TASKS` definitions in `types.ts`; assigned in `player.taskIds`, completed in `player.completedTasks`, global progress in `room.totalTasksDone`.               |
| **7. Vote Storage**         | Merged map on room doc: `room.votes[voterId] = targetPlayerId \| "SKIP"`. Tallied in `evaluateVotes()`.                                                               |
| **8. Role Storage**         | In each player doc: `role: "MAFIA" \| "AGENT"` assigned by host on game start.                                                                                        |
| **9. Firebase Sync**        | Realtime client SDK (`src/lib/firebase.ts`); Firestore security rules authorize authenticated users to update rooms and players.                                      |

---

## User Review Required

> [!IMPORTANT]
> **Zero Disruption to Existing Logic**: We are NOT replacing Firebase, authentication, WebRTC voice chat, task mini-games, voting, or sabotage logic. The 3D layer acts as the physical embodiment of the `PLAYING` state. During `MEETING` or `GAME_OVER`, the game transitions into the existing polished voting and cinematic screens.

> [!TIP]
> **View Toggle in Phase 1**: In Phase 1, we will include a toggle switch (`[3D Campus]` / `[Classic 2D]`) in the header during `PLAYING` mode so players and developers can test the new 3D world while keeping the existing 2D task cards accessible as a fallback.

---

## Proposed Changes (Phase 1)

### 1. Dependencies

#### [MODIFY] [package.json](file:///Users/mac/kaiaversity/package.json)

Install:

- `three`: `^0.186.0`
- `@types/three`: `^0.186.0`
- `@react-three/fiber`: `^9.7.0`
- `@react-three/drei`: `^10.7.8`

---

### 2. 3D Game Components (`src/components/game/game3d/`)

#### [NEW] [collision.ts](file:///Users/mac/kaiaversity/src/components/game/game3d/collision.ts)

- 2D/3D Axis-Aligned Bounding Box (AABB) & wall segment collision system.
- Smooth sliding along walls when moving diagonally into obstacles.
- Map boundary limits to prevent falling off the campus station.

#### [NEW] [CampusMap.tsx](file:///Users/mac/kaiaversity/src/components/game/game3d/CampusMap.tsx)

- Low-poly stylized futuristic campus facility (100% original, NOT Among Us):
  - **Central Hall**: Hexagonal hub with glowing KAIA holographic emblem.
  - **Command Center**: Control consoles, holographic globe, overhead status displays.
  - **Computer & Robotics Lab**: Server racks, workstations, glowing robotic arms.
  - **Power Room**: Main generator core, high-voltage conduits, hazard striping.
  - **MedBay**: Health scanners, diagnostic pods, clean neon blue floor accents.
  - **Research & Storage**: Energy containers, crates, analysis benches.
  - **Hallways & Bulkheads**: Connected corridors with neon floor strip lights and futuristic doorway frames.
- Soft directional shadows, ambient station glow, and neon emissive accents.

#### [NEW] [PlayerCharacter.tsx](file:///Users/mac/kaiaversity/src/components/game/game3d/PlayerCharacter.tsx)

- Stylized original 3D humanoid character:
  - Rounded capsule body with customizable team color
  - Curved cybernetic visor with animated digital eye glow
  - Mini jetpack/thruster unit and antenna
  - Torso jacket/suit accents and boots
- Natural walking wobble, tilt, and idle breathing animation procedurally computed in `useFrame()`.

#### [NEW] [CameraController.tsx](file:///Users/mac/kaiaversity/src/components/game/game3d/CameraController.tsx)

- Elevated third-person / isometric chase camera.
- Smooth trailing (`lerp`) following player coordinates.
- Mouse orbit support (drag or hover to rotate angle).
- Collision buffer preventing the camera from clipping into walls.

#### [NEW] [Game3D.tsx](file:///Users/mac/kaiaversity/src/components/game/game3d/Game3D.tsx)

- Canvas wrapper using `@react-three/fiber`.
- Configured with `shadows`, ambient light, directional sun with soft shadows, and bloom/emissive materials.
- Handles keyboard input (WASD, Arrow Keys, Shift for sprint) and touch/mouse interaction.

---

### 3. Integration with Existing Game

#### [MODIFY] [UndercoverGame.tsx](file:///Users/mac/kaiaversity/src/components/game/UndercoverGame.tsx)

- Import `Game3D`.
- In the `PLAYING` status screen, render `Game3D` as the primary view area.
- Add an interactive HUD overlay on top of the 3D canvas showing:
  - Movement controls reminder (`WASD / Arrows to Move • Shift to Sprint`)
  - Secret Role indicator badge
  - Emergency Meeting button
  - View toggle switch (`3D Campus` / `2D Console`)
- Existing task dialogs, emergency meetings, voice mic, and sabotage banners remain active and overlay directly over the 3D canvas.

---

## Verification Plan

### Automated Tests

- `npx tsc --noEmit` — strict TypeScript type-checking to ensure 0 type errors with Three.js/R3F.
- `npm run build` — Next.js production build verification.

### Interactive Browser Verification

1. Open `http://localhost:3000/campus/undercover`
2. Create or join a lobby, start the mission.
3. Once the role reveal completes and status enters `PLAYING`:
   - Verify the 3D KAIA Campus renders with lighting, metallic floors, and glowing neon accents.
   - Verify the local stylized humanoid character spawns in the Central Hall.
   - Test WASD and Arrow key movement: check forward, backward, strafe, and sprint (Shift).
   - Test wall collisions: walk into walls and verify the character slides smoothly without clipping through.
   - Test camera: rotate with mouse and verify smooth trailing.
   - Test toggle between 3D view and 2D console view.
   - Verify voice chat mic toggle and emergency meeting button function without interruption.

You are working directly inside my existing KAIAVERSITY project in this IDE.

IMPORTANT:
This is an EXISTING production/project codebase. Do NOT create a new project.

My goal is to add a polished 3D social-deduction mini-game to the existing KAIAVERSITY website by upgrading the existing Undercover game.

Before changing anything, inspect the existing project and understand its architecture.

==================================================
STEP 1 — INSPECT THE EXISTING PROJECT
=====================================

First inspect:

- package.json
- src/app/
- src/components/
- existing Undercover game files
- Firebase configuration
- Firestore database structure
- authentication
- existing game state
- existing multiplayer logic
- existing voice chat
- existing task mini-games
- existing UI components

Find and inspect the files related to:

- Undercover
- game state
- players
- rooms
- roles
- voting
- tasks
- sabotage
- voice chat

Do NOT immediately rewrite anything.

After inspecting the code, determine:

1. What framework/version is being used?
2. What 3D libraries are already installed?
3. How does the current Undercover game work?
4. How are players synchronized?
5. How are rooms synchronized?
6. How are tasks stored?
7. How are votes stored?
8. How are roles stored?
9. How is the current game state synchronized through Firebase?

Reuse the existing architecture wherever possible.

==================================================
MAIN OBJECTIVE
==============

Transform the existing Undercover game into a 3D multiplayer social-deduction game.

The existing game should remain functional.

Do NOT create a separate application.

Do NOT create a separate backend.

Do NOT replace Firebase.

Do NOT remove existing authentication.

Do NOT remove existing room/lobby functionality.

Do NOT remove existing voting functionality.

Do NOT remove existing tasks.

Do NOT remove existing sabotage.

Do NOT remove existing voice chat.

Instead, integrate a 3D gameplay layer into the existing Undercover game.

==================================================
GAME CONCEPT
============

Create an ORIGINAL 3D social-deduction game inside KAIAVERSITY.

The setting is a futuristic educational campus called:

KAIA CAMPUS

Players are students/staff inside a futuristic campus facility.

Some players are secretly INFILTRATORS.

Other players are AGENTS.

Agents must complete tasks and identify the infiltrators.

Infiltrators must secretly sabotage the campus and eliminate agents without being discovered.

IMPORTANT:

Do NOT copy Among Us.

Do NOT use Among Us characters.

Do NOT use Among Us maps.

Do NOT use Among Us assets.

Do NOT copy Among Us UI.

Do NOT copy Among Us terminology unnecessarily.

The game should have its own KAIAVERSITY identity.

==================================================
3D TECHNOLOGY
=============

If a 3D library is not already installed, use:

Three.js
React Three Fiber
@react-three/drei

Use the existing project architecture.

Do not install unnecessary packages.

Create the 3D game as modular React components.

Suggested structure:

src/components/game3d/

Game3D.tsx
GameWorld.tsx
PlayerCharacter.tsx
RemotePlayer.tsx
CameraController.tsx
CampusMap.tsx
Room.tsx
Door.tsx
TaskStation.tsx
InteractionSystem.tsx
GameHUD.tsx
MiniMap.tsx
SabotageEffects.tsx

Adapt the structure to the existing project rather than blindly creating these exact files.

==================================================
3D CAMPUS MAP
=============

Create a small connected futuristic campus.

Rooms:

- Central Hall
- Command Center
- Computer Lab
- Robotics Lab
- Research Lab
- Media Studio
- Power Room
- Security Room
- Storage
- Student Commons

The rooms must be physically connected.

Create:

- Hallways
- Doors
- Walls
- Floors
- Windows
- Computer terminals
- Screens
- Tables
- Chairs
- Power equipment
- Security cameras
- Cables
- Storage containers
- Laboratory equipment

Use low-poly stylized 3D graphics.

The environment should feel:

- Futuristic
- Clean
- Slightly mysterious
- Educational
- Modern
- Game-like

Use lighting, shadows and emissive materials to make the environment visually attractive.

==================================================
PLAYER CHARACTER
================

Create original stylized 3D humanoid characters.

Each player should have:

- Body
- Head
- Hair/accessory
- Shirt/jacket
- Pants
- Shoes

Players should have different colors and accessories.

Do not use copyrighted character models.

The local player should be clearly identifiable.

Add:

- Idle animation
- Walking animation
- Running animation
- Smooth rotation

If custom 3D models are not available, initially create the characters using simple Three.js geometry.

Do not block development waiting for external models.

==================================================
PLAYER CONTROLS
===============

Desktop:

WASD / Arrow Keys
→ Move

Mouse
→ Rotate camera

Shift
→ Sprint

E
→ Interact

ESC
→ Close interaction/mini-game

Create smooth movement.

Prevent players from walking through walls.

Use collision detection appropriate for the map.

==================================================
CAMERA
======

Use a smooth third-person camera.

Default camera:

Slightly elevated behind the player.

Features:

- Follow player
- Smooth camera movement
- Mouse rotation
- Camera collision
- Adjustable distance
- No wall clipping

The player must remain visible.

==================================================
MULTIPLAYER
===========

VERY IMPORTANT:

Use the EXISTING Firebase/Firestore multiplayer architecture.

Do NOT create another multiplayer backend.

The existing room system must remain the source of truth.

Synchronize remote players including:

- Player ID
- Display name
- Position
- Rotation
- Alive/dead state
- Current room
- Relevant interaction state

Do NOT write player position to Firestore every animation frame.

Use throttled updates.

Target approximately:

5–10 position updates per second.

Interpolate remote player movement locally so remote characters move smoothly.

==================================================
EXISTING GAME STATE
===================

Reuse the existing game state.

Do not create duplicate versions of:

- Room state
- Player state
- Role state
- Voting state
- Task state
- Sabotage state

If the existing architecture needs an adapter for the 3D layer, create one clean adapter/hook instead.

==================================================
TASKS
=====

Turn existing tasks into physical 3D task stations.

Examples:

Computer Terminal
→ Upload data

Power Panel
→ Repair electrical system

Research Station
→ Scan sample

Network Panel
→ Repair connection

Media Console
→ Calibrate frequency

Generator
→ Restore power

When the player approaches:

[E] INTERACT

When the player presses E:

Open the existing task mini-game where possible.

Do NOT unnecessarily rewrite existing task logic.

The physical 3D station should be connected to the existing task completion system.

==================================================
INTERACTION SYSTEM
==================

Create proximity-based interaction.

Example:

Player approaches Power Panel.

Display:

[E] Repair Power System

Player presses E.

Open the task.

After successful completion:

Update the existing task state.

The interaction system should work with:

- Tasks
- Doors
- Sabotage stations
- Bodies
- Emergency buttons

==================================================
INFILTRATOR GAMEPLAY
====================

Keep the existing role system if possible.

If the player is an INFILTRATOR:

They can:

- Sabotage systems
- Move around the campus
- Pretend to perform tasks
- Eliminate players using the existing game logic
- Avoid being detected

Do not expose the infiltrator role to other players.

==================================================
SABOTAGE
========

Convert the existing sabotage mechanics into 3D environmental events.

POWER FAILURE:

- Campus lights become darker
- Emergency lights activate
- Screens flicker
- Warning lights activate
- Alarm sound plays

COMMUNICATION FAILURE:

- Computer terminals show errors
- Communication panels display warning messages
- HUD displays an emergency warning

Players must physically travel to the appropriate station to repair the sabotage.

Keep the existing sabotage state synchronized through Firebase.

==================================================
ELIMINATED PLAYERS
==================

When an existing game state marks a player as eliminated:

Represent that player in the 3D world appropriately.

Create a simple downed character/body representation.

Nearby players should see:

[E] REPORT

When reported:

Trigger the EXISTING meeting system.

Do not create a completely separate voting system.

==================================================
MEETING
=======

Reuse the existing voting system.

When a meeting starts:

- Freeze 3D player movement
- Temporarily change camera/UI
- Display meeting interface
- Display players
- Display alive/dead status
- Allow voting
- Synchronize votes through the existing Firebase system

After voting:

Return players to the 3D world if the game continues.

==================================================
HUD
===

Create a modern KAIAVERSITY-themed HUD.

Show:

Top-left:
Objectives

Top-center:
Game status

Top-right:
Players alive / player list

Bottom:
[E] interaction prompt

Task progress:
Current completed task percentage

Emergency:
Large warning when sabotage occurs

Do not make the HUD look like Among Us.

Use KAIAVERSITY's existing visual language where appropriate.

==================================================
MINI MAP
========

Add a small 2D mini-map.

Show:

- Campus layout
- Local player
- Visible players
- Important task locations
- Active sabotage location

Do not reveal hidden information that players should not know.

==================================================
VOICE CHAT
==========

Preserve the existing WebRTC voice chat.

Do not replace it.

During normal gameplay:

Voice chat should continue working according to the existing implementation.

During meetings:

Use the existing voice behavior if already implemented.

Do not break the current voice system.

==================================================
GAME FLOW
=========

Existing flow should become:

Undercover page

↓

Create / Join Room

↓

Lobby

↓

Players join

↓

Host starts game

↓

Role Reveal

↓

3D KAIA CAMPUS

↓

Players move around

↓

Tasks / Sabotage

↓

Player eliminated

↓

Body discovered

↓

Report

↓

Existing Meeting System

↓

Voting

↓

Ejection

↓

Return to 3D campus

↓

Continue

↓

Victory / Defeat

==================================================
MOBILE
======

Do not prioritize mobile before desktop.

First make the desktop version stable.

After desktop works, add:

- Virtual joystick
- Touch camera
- Touch interact button

Make sure the 3D canvas does not break the existing dashboard layout.

==================================================
PERFORMANCE
===========

This is extremely important.

Optimize the game for normal laptops.

Do NOT:

- Update Firestore every frame
- Create unnecessary React state updates
- Load huge textures
- Use unnecessarily complex 3D models
- Render unnecessary objects
- Create excessive particle effects

Use:

- Low-poly geometry
- Instancing where appropriate
- Interpolation
- Throttled network updates
- Efficient collision detection
- Proper resource disposal

==================================================
DEVELOPMENT STRATEGY
====================

DO NOT IMPLEMENT EVERYTHING AT ONCE.

Implement in phases.

PHASE 1:

Create:

1. 3D canvas
2. Basic campus map
3. Local player
4. WASD movement
5. Third-person camera
6. Basic collision
7. Existing Undercover route integration

Make sure the existing website still works.

PHASE 2:

Add:

8. Existing Firebase room integration
9. Remote player characters
10. Player position synchronization
11. Smooth interpolation

PHASE 3:

Add:

12. 3D task stations
13. Interaction system
14. Existing task integration

PHASE 4:

Add:

15. Bodies
16. Report interaction
17. Existing meeting integration
18. Voting return flow

PHASE 5:

Add:

19. 3D sabotage effects
20. Emergency lighting
21. Sabotage repair stations

PHASE 6:

Add:

22. Mini-map
23. Animations
24. Sound effects
25. Visual polish
26. Mobile controls

After EACH phase:

- Run TypeScript checks
- Run lint/build checks
- Fix errors
- Verify existing features are not broken

==================================================
CRITICAL RULE
=============

Before making changes, inspect the current codebase.

Do not assume file names or architecture.

If an existing component already performs a required function, reuse it.

Do not duplicate functionality.

Do not delete existing working functionality just to simplify the implementation.

Do not rewrite the entire Undercover game.

The goal is:

EXISTING KAIAVERSITY UNDERCOVER GAME

- # 3D GAMEPLAY LAYER

POLISHED KAIAVERSITY 3D UNDERCOVER GAME

Start with PHASE 1 only.

After PHASE 1 is working and verified, continue to PHASE 2.
